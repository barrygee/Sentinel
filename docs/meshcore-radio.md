# Connecting a MeshCore radio

COMMS can show the MeshCore mesh your own companion radio hears: nodes on the map, packets as they arrive, and the messages your radio can read. Sentinel only listens. It never makes the radio transmit.

## Before you start

- Flash the radio with MeshCore's **companion** firmware: the Bluetooth kind for a wireless connection.
- Put the radio within Bluetooth range of the computer **Sentinel runs on**, not the one you view it from.
- **Disconnect it from your phone.** A radio talks to one app at a time, and doesn't show up in a scan while something else holds it.
- Set the radio's position in the MeshCore app. That is where the map shows it; Sentinel's own location isn't used.

## Add the radio

1. Open **Settings › COMMS › MESH › Companion Radio** and click **+ ADD A COMPANION RADIO**.
2. Leave **Connection** on **BLUETOOTH**, click **SCAN** and choose your radio.
3. On Linux, type the radio's **PIN**: six digits, on its screen. A radio without a screen often uses 123456.
4. Click **APPLY CHANGES**. The line under the radio's name says when it is connected.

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

## Sharing the radio with your phone

- **Status › DISABLED** lets go of the radio, so your phone can connect. Set it back to **ENABLED** afterwards.
- **Messages › READ** takes waiting messages off the radio to show them in Sentinel, so your phone won't get them. **LEAVE** keeps them for your phone. Channel messages can still appear, as Sentinel reads the packets themselves.
