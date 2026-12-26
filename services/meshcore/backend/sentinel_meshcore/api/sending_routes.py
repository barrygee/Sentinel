"""Sending a message through the companion radio, and the login that guards it."""

from __future__ import annotations

from typing import Annotated, NoReturn

from fastapi import APIRouter, Cookie, HTTPException, Path, Request, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

from sentinel_meshcore.sending.message_sender import MAX_MESSAGE_BYTES, MessageSender, text_limit_bytes
from sentinel_meshcore.sending.outgoing import (
    OutcomeUnknownError,
    RadioRefusedError,
    SendingError,
    SendingLimitedError,
    WrongLoginError,
)
from sentinel_meshcore.store.tables import MeshRadio
from sentinel_meshcore.views import MessageView

MAX_USERNAME_LENGTH = 32
MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128
# Holds a browser's leave to send, where the page's own scripts can't read it.
SENDING_COOKIE = "mesh_sending"
# As long as browsers keep a cookie; sending renews it. A changed login ends it sooner.
_COOKIE_LIFETIME_S = 400 * 24 * 60 * 60

PublicKey = Annotated[str, Path(pattern=r"^[0-9a-f]{64}$")]
ScopeName = Annotated[str, Path(min_length=1, max_length=64)]
SendingToken = Annotated[str, Cookie(alias=SENDING_COOKIE, max_length=200)]


class _Request(BaseModel):
    # An error in the log must not repeat a password.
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


class SignInRequest(_Request):
    """The sending login, to let this browser send."""

    username: str = Field(min_length=1, max_length=MAX_USERNAME_LENGTH)
    password: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)


class SendingLoginRequest(_Request):
    """The new sending login, with the current password when there is one. No new password turns sending off."""

    current_password: str = Field(default="", alias="currentPassword", max_length=MAX_PASSWORD_LENGTH)
    username: str = Field(default="", max_length=MAX_USERNAME_LENGTH)
    new_password: str = Field(alias="newPassword")


class NewScopeRequest(_Request):
    """A scope to add to the list, with or without its "#"."""

    name: str = Field(min_length=1, max_length=64)


class ChannelScopeRequest(_Request):
    """The scope a channel's messages are limited to; empty leaves them to the radio's own setting."""

    channel_index: int = Field(alias="channelIndex", ge=0, le=255)
    channel_name: str = Field(alias="channelName", min_length=1, max_length=64)
    scope: str = Field(max_length=64)


class DefaultScopeRequest(_Request):
    """The scope the radio itself falls back on; empty is none."""

    scope: str = Field(max_length=64)


class RadioLocationRequest(_Request):
    """Where a radio is, in degrees. Both null removes its location."""

    public_key: str = Field(alias="publicKey", pattern=r"^[0-9a-f]{64}$")
    latitude: float | None = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float | None = Field(ge=-180, le=180, allow_inf_nan=False)

    @model_validator(mode="after")
    def _check_both_or_neither(self) -> RadioLocationRequest:
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("a location needs both a latitude and a longitude")
        return self

    def position(self) -> tuple[float, float] | None:
        """Latitude and longitude, or None to remove the location."""
        return None if self.latitude is None or self.longitude is None else (self.latitude, self.longitude)


class RadioLocationResponse(BaseModel):
    """Where the radio says it is, in degrees."""

    latitude: float
    longitude: float


class SendingChannelResponse(BaseModel):
    """A channel on the radio."""

    index: int
    name: str
    scope: str = Field(description="The scope its messages are limited to; empty is the radio's own setting")


class SendingContactResponse(BaseModel):
    """Someone the radio can write to directly."""

    public_key: str = Field(serialization_alias="publicKey")
    name: str | None


class SendingRadioResponse(BaseModel):
    """The connected radio, and whom it can write to."""

    name: str
    channels: list[SendingChannelResponse]
    contacts: list[SendingContactResponse]
    default_scope: str | None = Field(
        serialization_alias="defaultScope",
        description="The scope the radio falls back on; empty is none, and null that its firmware has no such setting",
    )
    channel_text_bytes: int = Field(
        serialization_alias="channelTextBytes", description="Longest text on a channel, which also carries the name"
    )
    direct_text_bytes: int = Field(serialization_alias="directTextBytes", description="Longest text to a contact")


class SendingResponse(BaseModel):
    """Whether a message can be sent now."""

    login_set: bool = Field(serialization_alias="loginSet", description="False means sending is off")
    signed_in: bool = Field(serialization_alias="signedIn", description="Whether this browser can send")
    scopes: list[str] = Field(description="The scopes a channel can be limited to")
    radio: SendingRadioResponse | None = Field(description="Null while no companion radio is connected")


class KnownRadioResponse(BaseModel):
    """A companion radio that is connected, or was."""

    public_key: str = Field(serialization_alias="publicKey")
    name: str
    transport: str = Field(description="How it is, or was last, connected: ble, serial or tcp")
    connected: bool = Field(description="Its location can be changed only while it is connected")
    location: RadioLocationResponse | None = Field(description="Null when it had none")
    shares_location: bool = Field(
        serialization_alias="sharesLocation", description="Whether the radio includes its location in its adverts"
    )
    last_connected_at: int = Field(serialization_alias="lastConnectedAt", description="Unix milliseconds")


class KnownRadiosResponse(BaseModel):
    """Every companion radio that has been connected, and whether this browser can change the connected one."""

    login_set: bool = Field(serialization_alias="loginSet", description="False means nothing can be changed")
    signed_in: bool = Field(serialization_alias="signedIn", description="Whether this browser can change it")
    radios: list[KnownRadioResponse]


def _known_radio_response(radio: MeshRadio, connected_key: str | None) -> KnownRadioResponse:
    location = (
        None
        if radio.latitude is None or radio.longitude is None
        else RadioLocationResponse(latitude=radio.latitude, longitude=radio.longitude)
    )
    return KnownRadioResponse(
        public_key=radio.public_key,
        name=radio.name,
        transport=radio.transport,
        connected=radio.public_key == connected_key,
        location=location,
        shares_location=radio.shares_location,
        last_connected_at=radio.last_connected_ms,
    )


def _refuse(error: SendingError) -> NoReturn:
    """Answer with the reason, and a status that tells the kinds of failure apart."""
    status, headers = 409, None
    match error:
        case WrongLoginError():
            status = 403
        case SendingLimitedError():
            status, headers = 429, {"Retry-After": str(error.retry_after_s)}
        case RadioRefusedError():
            status = 502
        case OutcomeUnknownError():
            status = 504
    raise HTTPException(status_code=status, detail=str(error), headers=headers) from error


def _check_new_login(username: str, password: str) -> None:
    """Refuse an unfit login. Not a validator on the request: its error would send the password back."""
    reason = None
    if len(password) > MAX_PASSWORD_LENGTH:
        reason = f"Use at most {MAX_PASSWORD_LENGTH} characters for the password."
    elif password and len(password) < MIN_PASSWORD_LENGTH:
        reason = f"Use at least {MIN_PASSWORD_LENGTH} characters for the password."
    elif password and not (username.strip() and username.isprintable()):
        reason = "Enter a username."
    if reason is not None:
        raise HTTPException(status_code=422, detail=reason)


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


async def _radio_response(sender: MessageSender) -> SendingRadioResponse | None:
    """The connected radio as the API gives it, or None."""
    radio = sender.ready_radio()
    if radio is None:
        return None
    scopes = await sender.channel_scopes(radio)
    return SendingRadioResponse(
        name=radio.name,
        channels=[
            SendingChannelResponse(index=target.index, name=sender.channel_label(target), scope=scope)
            for target, scope in zip(radio.channels, scopes, strict=True)
        ],
        contacts=[
            SendingContactResponse(public_key=contact.public_key, name=contact.name) for contact in radio.contacts
        ],
        default_scope=radio.default_scope,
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
            login_set=await sender.login.is_set(),
            signed_in=await sender.login.accepts(token),
            scopes=await sender.scope_names(),
            radio=await _radio_response(sender),
        )

    @router.put("/sending/login", status_code=204)
    async def change_sending_login(body: SendingLoginRequest, request: Request, response: Response) -> None:
        """Set the username and password that sending needs, change them, or remove them to turn sending off.

        Every other browser then has to sign in with the new ones before it can send again.
        """
        _check_new_login(body.username, body.new_password)
        try:
            token = await sender.login.change(body.current_password, body.username, body.new_password)
        except SendingError as exc:
            _refuse(exc)
        _remember_browser(request, response, token)

    @router.post("/sending/sign-in", status_code=204)
    async def sign_in_to_send(body: SignInRequest, request: Request, response: Response) -> None:
        """Let this browser send from now on, for the right username and password."""
        try:
            token = await sender.login.sign_in(body.username, body.password)
        except SendingError as exc:
            _refuse(exc)
        _remember_browser(request, response, token)

    @router.post("/sending/scopes", status_code=204)
    async def add_scope(body: NewScopeRequest, token: SendingToken = "") -> None:
        """Add a scope for channels to use. 403 is a browser that hasn't signed in, 409 an unfit name."""
        try:
            await sender.add_scope(token, body.name)
        except SendingError as exc:
            _refuse(exc)

    @router.delete("/sending/scopes/{name}", status_code=204)
    async def remove_scope(name: ScopeName, token: SendingToken = "") -> None:
        """Remove a scope. 409 says which channel on the radio still uses it."""
        try:
            await sender.remove_scope(token, name)
        except SendingError as exc:
            _refuse(exc)

    @router.put("/sending/channel-scope", status_code=204)
    async def choose_channel_scope(body: ChannelScopeRequest, token: SendingToken = "") -> None:
        """Limit a channel's messages to one scope, so that repeaters set to it pass them on.

        403 is a browser that hasn't signed in, and 409 that it can't be set, with the reason.
        """
        try:
            await sender.choose_scope(token, body.channel_index, body.channel_name, body.scope)
        except SendingError as exc:
            _refuse(exc)

    @router.put("/sending/default-scope", status_code=204)
    async def set_default_scope(body: DefaultScopeRequest, token: SendingToken = "") -> None:
        """Set the scope the companion radio falls back on, which it keeps. Nothing is transmitted.

        The errors are those of sending a message, with the reason.
        """
        try:
            await sender.set_default_scope(token, body.scope)
        except SendingError as exc:
            _refuse(exc)

    @router.get("/sending/radios", response_model=KnownRadiosResponse)
    async def known_radios(token: SendingToken = "") -> KnownRadiosResponse:
        """The companion radios that have been connected, the latest first, with their locations."""
        connected = sender.ready_radio()
        return KnownRadiosResponse(
            login_set=await sender.login.is_set(),
            signed_in=await sender.login.accepts(token),
            radios=[
                _known_radio_response(radio, connected.public_key if connected else None)
                for radio in await sender.known_radios()
            ],
        )

    @router.delete("/sending/radios/{public_key}", status_code=204)
    async def forget_radio(public_key: PublicKey, token: SendingToken = "") -> None:
        """Take a radio off the list. 409 is one that is connected. The radio itself is not touched."""
        try:
            await sender.forget_radio(token, public_key)
        except SendingError as exc:
            _refuse(exc)

    @router.put("/sending/location", status_code=204)
    async def set_radio_location(body: RadioLocationRequest, token: SendingToken = "") -> None:
        """Set a connected radio's own latitude and longitude, which it keeps. Nothing is transmitted.

        409 is a radio that isn't connected. The other errors are those of sending a message, with the reason.
        """
        try:
            await sender.set_location(token, body.public_key, body.position())
        except SendingError as exc:
            _refuse(exc)

    @router.post("/messages", response_model=MessageView)
    async def send_message(
        body: SendMessageRequest, request: Request, response: Response, token: SendingToken = ""
    ) -> MessageView:
        """Transmit one message, once. It answers when the radio has taken it, not when it arrives.

        403 is a browser that hasn't signed in, 409 that sending isn't possible as things are, 429 a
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
