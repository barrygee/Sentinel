# Connecting a MeshCore radio

COMMS can show the MeshCore mesh your own companion radio hears: nodes on the map, packets as they arrive, and the messages your radio can read. It can also send messages through the radio, once you turn that on. Nothing is ever sent on its own.

## Before you start

- Flash the radio with MeshCore's **companion** firmware: the Bluetooth kind for a wireless connection.
- Put the radio within Bluetooth range of the computer **Sentinel runs on**, not the one you view it from.
- **Disconnect it from your phone.** A radio talks to one app at a time, and doesn't show up in a scan while something else holds it.

## Add the radio

1. Open **Settings › COMMS › MESH › Companion Radio** and click **+ ADD A COMPANION RADIO**.
2. Leave **Connection** on **BLUETOOTH**, click **SCAN** and choose your radio.
3. On Linux, type the radio's **PIN**: six digits, on its screen. A radio without a screen often uses 123456.
4. Click **APPLY CHANGES**. The line under the radio's name says when it is connected.

## Set your radios' locations

The map shows a radio where the radio itself says it is; Sentinel's own location isn't used. Set it in the MeshCore app, or in Sentinel once [transmit is on](#transmit-messages):

1. Open **Settings › COMMS › MESH** and find **Radio Locations**. Every radio you have connected is listed, each with its own location.
2. Type the **Latitude** and **Longitude** in degrees, with south and west negative, and click **SAVE TO RADIO**. **REMOVE LOCATION** clears them.

A radio's fields work only while that radio is connected, over Bluetooth, USB or your network. Sentinel connects to one radio at a time, so to change another's, choose it under **Companion Radio** first. Until then its last known location is shown. **FORGET RADIO** takes one you no longer use off the list.

The radio keeps the location, and saving it transmits nothing. If the radio is set to share its location, others see it when the radio next announces itself; the list says whether it is. A radio with GPS turned on may replace what you type.

## On a Mac

macOS asks two things, both in windows on the computer Sentinel runs on:

1. **Whether Python may use Bluetooth**, on the first scan. Sentinel runs in Python, so allow it, then scan again. To change it later: **System Settings › Privacy & Security › Bluetooth**.
2. **The radio's PIN**, the first time it connects. That is why Settings has no PIN field on a Mac.

Bluetooth works in the installed Sentinel (`./install.sh`). Started from a terminal or another app, Sentinel can use Bluetooth only if macOS allows that app to.

## On Linux

Sentinel uses BlueZ, so its `bluetooth` service must be running. If scanning is refused, let the service account use Bluetooth, then restart Sentinel:

```bash
sudo usermod -aG bluetooth sentinel
```

```bash
sudo sentinel restart
```

## USB or your network instead

- **USB** needs the firmware's USB kind, and the device's name: such as `/dev/ttyUSB0` or `/dev/ttyACM0` on Linux, or `/dev/cu.usbmodem…` on a Mac.
- **NETWORK** is for a radio with MeshCore's Wi-Fi companion firmware: its address, and its port (5000 unless you changed it).

On Linux the main app sees no devices, on purpose. To let it use a USB radio, run `sudo systemctl edit sentinel-app.service`, add the lines below, and restart Sentinel:

```ini
[Service]
PrivateDevices=no
DevicePolicy=closed
DeviceAllow=char-ttyUSB rw
DeviceAllow=char-ttyACM rw
SupplementaryGroups=dialout
```

## History

Sentinel keeps the packets, links and messages it hears for 24 hours. Change that in **Settings › COMMS › MESH**:

- **Mesh History** is how long to keep them, from 1 minute to 10080 (a week). Nodes are kept for longer. A message you transmit is kept for at least an hour, because the [limit on transmitting time](#transmit-messages) is worked out from it.
- **Mesh Traffic Shown** is **RETAINED** to see all of that, or **LIVE ONLY** to see just the packets and links heard since you opened the page. Everything is recorded either way, so you can change back later.
- **Mesh Label Fields** chooses what each node's label on the map shows: its symbol and name to begin with, and its role, when it was last heard, the start of its key and its position if you want them.

## Transmit messages

Transmit is off until you set a username and password.

1. Open **Settings › COMMS › MESH › Transmit**, type a **Username** and a **Password** of at least 8 characters, and click **TURN ON TRANSMIT**. There are no default ones. The browser you set them from can now transmit.
2. In **COMMS › MESH**, open **Messages** and choose a channel or contact; it opens in the list. They are the ones set up on your radio; add more in the MeshCore app.
3. Write the message and click **Transmit**.

Any other browser asks you to sign in once, then can transmit from then on. Changing the password signs out every browser but the one you change it from: do that if you lose a device. The login is only for transmitting. Without it, anyone on your network could transmit from your radio.

What it says under your message:

| Shown | Meaning |
|---|---|
| Delivered | The person's radio confirmed it. |
| Transmitted, not confirmed | No confirmation yet. Nothing is repeated by itself, so transmit it again if you need to. |
| Transmitted, passed on by a repeater | A channel message that a repeater was heard repeating. Nobody confirms channel messages. |
| May not have been transmitted | The radio didn't answer. |
| Not transmitted | The radio refused it, or the connection was lost first. |

- **The password and messages cross your network.** Open Sentinel over [HTTPS](https.md) so nobody else on it can read them.
- **Forgotten username or password:** run `sentinel reset-transmit-login` on the computer Sentinel runs on (with `sudo` on Linux), then set new ones. After five wrong tries, nobody can sign in for 5 minutes; browsers already signed in can still transmit.
- **Who can read a message:** everyone with the channel's key, and anyone at all on **Public**. Direct messages are encrypted for the one person.

### Scopes

A repeater can be set to pass on only the messages of certain MeshCore regions. A **scope** is the name of one, so a channel's messages may need the right scope to travel further than the first repeater. Ask whoever runs your local repeaters which they use.

1. In **COMMS**, choose **MESH** in the left rail, then **SCOPES** beneath it. Type the scope's name, with or without its `#`, and click **Add**. Capitals count.
2. Choose one for each channel, under **Channels** in the same place or at the top of the channel in **Messages**, where **Add a scope…** adds one and chooses it. It is saved at once, for every browser.

3. Under **Radio's own setting**, choose the scope the radio falls back on, or **None**. The radio keeps this one itself, so the MeshCore app shows it too.

**The radio's own setting** leaves a channel to that default. Direct messages always use it. If the radio's firmware is too old for scopes, a message that needs one isn't transmitted, and Sentinel says so. A scope that a channel uses can't be removed until the channel has another. Private regions, whose names start with `$`, aren't supported.

### Transmitting time

Licence-exempt bands limit how much of the time a radio may transmit: in the UK, 10% of the time on 869.4 to 869.65 MHz, where MeshCore works, with up to 500 mW radiated power ([Ofcom IR 2030](https://www.ofcom.org.uk/siteassets/resources/documents/spectrum/interface-requirements/ir-2030.pdf)). Sentinel estimates each message's time on air and stops at half the limit in any hour, because the radio also transmits by itself. On a frequency it doesn't know, it uses a 1% limit.

Sentinel doesn't change the radio's frequency or power. Keeping those within the law, antenna gain included, is up to you.

## Sharing the radio with your phone

- **Status › DISABLED** lets go of the radio, so your phone can connect. Set it back to **ENABLED** afterwards.
- **Messages › READ** takes waiting messages off the radio to show them in Sentinel, so your phone won't get them. **LEAVE** keeps them for your phone. Channel messages can still appear, as Sentinel reads the packets themselves.
