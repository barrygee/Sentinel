"""Sending a message through the companion radio, and the PIN that guards it."""

from __future__ import annotations

from typing import Annotated, NoReturn

from fastapi import APIRouter, Cookie, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from sentinel_meshcore.sending.message_sender import MAX_MESSAGE_BYTES, MessageSender, text_limit_bytes
from sentinel_meshcore.sending.outgoing import (
    OutcomeUnknownError,
    RadioRefusedError,
    SendingError,
    SendingLimitedError,
    WrongPinError,
)
from sentinel_meshcore.views import MessageView

MIN_PIN_DIGITS = 4
MAX_PIN_DIGITS = 12
# Holds a browser's leave to send, where the page's own scripts can't read it.
SENDING_COOKIE = "mesh_sending"
# As long as browsers keep a cookie; sending renews it. The PIN itself ends it sooner.
_COOKIE_LIFETIME_S = 400 * 24 * 60 * 60

SendingToken = Annotated[str, Cookie(alias=SENDING_COOKIE, max_length=200)]


class _Request(BaseModel):
    # An error must not repeat a PIN.
    model_config = ConfigDict(populate_by_name=True, extra="forbid", hide_input_in_errors=True)


class SendMessageRequest(_Request):
    """A message for a channel (its index and name) or a contact (its public key), never both."""

    text: str = Field(min_length=1, max_length=MAX_MESSAGE_BYTES)
    channel_index: int | None = Field(default=None, alias="channelIndex", ge=0, le=255)
    channel_name: str | None = Field(default=None, alias="channelName", min_length=1, max_length=64)
    contact_key: str | None = Field(default=None, alias="contactKey", pattern=r"^[0-9a-f]{64}$")

    @model_validator(mode="after")
    def _check_one_target(self) -> SendMessageRequest:
        is_channel = self.channel_index is not None and self.channel_name is not None
        names_channel = self.channel_index is not None or self.channel_name is not None
        if is_channel == (self.contact_key is not None) or names_channel != is_channel:
            raise ValueError("a message is for either a channel or a contact")
        return self


class UnlockRequest(_Request):
    """The sending PIN, to let this browser send."""

    pin: str = Field(min_length=1, max_length=MAX_PIN_DIGITS)


class SendingPinRequest(_Request):
    """The new sending PIN ("" turns sending off), with the current one when there is one."""

    current_pin: str = Field(default="", alias="currentPin", max_length=MAX_PIN_DIGITS)
    new_pin: str = Field(alias="newPin", max_length=MAX_PIN_DIGITS)

    @field_validator("new_pin")
    @classmethod
    def _check_new_pin(cls, value: str) -> str:
        if value and not (len(value) >= MIN_PIN_DIGITS and value.isascii() and value.isdigit()):
            raise ValueError(f"a sending PIN is {MIN_PIN_DIGITS} to {MAX_PIN_DIGITS} digits")
        return value


class SendingChannelResponse(BaseModel):
    """A channel on the radio."""

    index: int
    name: str


class SendingContactResponse(BaseModel):
    """Someone the radio can write to directly."""

    public_key: str = Field(serialization_alias="publicKey")
    name: str | None


class SendingRadioResponse(BaseModel):
    """The connected radio, and whom it can write to."""

    name: str
    channels: list[SendingChannelResponse]
    contacts: list[SendingContactResponse]
    channel_text_bytes: int = Field(
        serialization_alias="channelTextBytes", description="Longest text on a channel, which also carries the name"
    )
    direct_text_bytes: int = Field(serialization_alias="directTextBytes", description="Longest text to a contact")


class SendingResponse(BaseModel):
    """Whether a message can be sent now."""

    pin_set: bool = Field(serialization_alias="pinSet", description="False means sending is off")
    unlocked: bool = Field(description="Whether this browser has given the PIN, and so can send")
    radio: SendingRadioResponse | None = Field(description="Null while no companion radio is connected")


def _refuse(error: SendingError) -> NoReturn:
    """Answer with the reason, and a status that tells the kinds of failure apart."""
    status, headers = 409, None
    match error:
        case WrongPinError():
            status = 403
        case SendingLimitedError():
            status, headers = 429, {"Retry-After": str(error.retry_after_s)}
        case RadioRefusedError():
            status = 502
        case OutcomeUnknownError():
            status = 504
    raise HTTPException(status_code=status, detail=str(error), headers=headers) from error


def _remember_browser(request: Request, response: Response, token: str) -> None:
    """Give this browser its token, or take it away with ""."""
    response.set_cookie(
        SENDING_COOKIE,
        token,
        max_age=_COOKIE_LIFETIME_S if token else 0,
        httponly=True,
        samesite="strict",
        secure=request.url.scheme == "https",
    )


def _radio_response(sender: MessageSender) -> SendingRadioResponse | None:
    """The connected radio as the API gives it, or None."""
    radio = sender.ready_radio()
    if radio is None:
        return None
    return SendingRadioResponse(
        name=radio.name,
        channels=[
            SendingChannelResponse(index=target.index, name=sender.channel_label(target)) for target in radio.channels
        ],
        contacts=[
            SendingContactResponse(public_key=contact.public_key, name=contact.name) for contact in radio.contacts
        ],
        channel_text_bytes=text_limit_bytes(radio, on_channel=True),
        direct_text_bytes=text_limit_bytes(radio, on_channel=False),
    )


def create_sending_router(sender: MessageSender) -> APIRouter:
    """The routes that make the radio transmit, and what a page needs to offer that."""
    router = APIRouter()

    @router.get("/sending", response_model=SendingResponse)
    async def sending_state(token: SendingToken = "") -> SendingResponse:
        """Whether sending is on, and the channels and contacts of the connected radio."""
        return SendingResponse(
            pin_set=await sender.pin.is_set(),
            unlocked=await sender.pin.accepts(token),
            radio=_radio_response(sender),
        )

    @router.put("/sending/pin", status_code=204)
    async def change_sending_pin(body: SendingPinRequest, request: Request, response: Response) -> None:
        """Set the PIN that sending needs, change it, or remove it to turn sending off.

        Every other browser then has to give the new PIN before it can send again.
        """
        try:
            token = await sender.pin.change(body.current_pin, body.new_pin)
        except SendingError as exc:
            _refuse(exc)
        _remember_browser(request, response, token)

    @router.post("/sending/unlock", status_code=204)
    async def unlock_sending(body: UnlockRequest, request: Request, response: Response) -> None:
        """Let this browser send from now on, for the right PIN."""
        try:
            token = await sender.pin.check(body.pin)
        except SendingError as exc:
            _refuse(exc)
        _remember_browser(request, response, token)

    @router.post("/messages", response_model=MessageView)
    async def send_message(
        body: SendMessageRequest, request: Request, response: Response, token: SendingToken = ""
    ) -> MessageView:
        """Transmit one message, once. It answers when the radio has taken it, not when it arrives.

        403 is a browser that hasn't given the PIN, 409 that sending isn't possible as things are, 429 a
        limit reached, 502 that the radio refused, and 504 that it may or may not
        have been sent.
        """
        try:
            message = await sender.send(
                token,
                body.text,
                channel_index=body.channel_index,
                channel_name=body.channel_name,
                contact_key=body.contact_key,
            )
        except SendingError as exc:
            _refuse(exc)
        _remember_browser(request, response, token)
        return MessageView.of(message)

    return router
