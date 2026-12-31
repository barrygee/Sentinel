# Getting started: Sentinel Suite

Sentinel Suite shows aircraft, satellites, ships, radio repeaters and your own radios on live maps. Everything it shows comes from your own radios and the data you load: it reads no feeds from the internet. This guide takes you from nothing to a running Sentinel Suite, one step at a time. Do each step in order, and check you see what it says before going on.

You need:

- A Linux computer (Debian, Ubuntu, or Raspberry Pi OS 64-bit on a Raspberry Pi 4 or 5) or a Mac with Apple Silicon.
- An internet connection for the install.
- Optional: an RTL-SDR dongle and antenna, to listen to radio.

## 1. Prepare the computer

**On Linux or a Raspberry Pi**, install Git:

```bash
sudo apt install git
```

**On a Mac**, open the **Terminal** app (**Cmd+Space**, type `Terminal`, **Return**), install Homebrew from [brew.sh](https://brew.sh), then Git:

```bash
brew install git
```

**You should see:** a version number when you run `git --version`.

## 2. Download Sentinel Suite

```bash
sudo mkdir -p /opt/sentinel-suite && sudo chown "$USER" /opt/sentinel-suite
git clone https://github.com/barrygee/sentinel-suite.git /opt/sentinel-suite
cd /opt/sentinel-suite
```

**You should see:** `Receiving objects: 100%`. Run every command from here on inside the `/opt/sentinel-suite` folder.

## 3. Install Sentinel Suite

```bash
./install.sh
```

Run it as yourself, not with `sudo`: it asks for your password when a step needs it. It asks which radio decoders to build; press **Return** to take the default (APRS, AIS and ADS-B). The first install takes a while, as it builds them (longer on a Pi).

**You should see:** the install end without an error, and `sentinel-suite status` show each part running. If anything is wrong, run `sentinel-suite doctor` and do what its **Fix:** lines say.

Sentinel Suite now starts by itself every time the computer starts (Linux) or you log in (Mac).

## 4. Open Sentinel Suite

Open **http://localhost:8160** in your browser.

**You should see:** the Sentinel Suite page, opened on **AIR**. Aircraft need a radio: until you set one up in steps 7 and 8, AIR shows a card saying it has no source.

From a phone or another computer, use this computer's IP address instead, such as `http://192.168.1.20:8160`.

## 5. Name this computer and set its location

1. Open **Settings**: the gear at the bottom right.
2. Go to **App Settings › NAME & LOCATION**. Click a card's title to open it.
3. Type a **Machine Name**, such as `Home`.
4. Under **Location**, type your latitude and longitude. To find them, right-click your home in Google Maps: the first line of the menu is the latitude, then the longitude.
5. Click **APPLY CHANGES**.

**You should see:** the maps centre on your location, and satellite passes are worked out for it.

## 6. Load the satellites

1. In **Settings**, go to **SPACE › Data Source**.
2. Pick a category, such as **Amateur radio**.
3. Click **UPDATE TLE**.

**You should see:** satellites moving on the **SPACE** map. Repeat this at least every 30 days: older orbit data is not used.

## 7. Add a radio (optional)

Skip this step if you have no RTL-SDR dongle.

1. Plug the dongle in. SDR Manager, which looks after this computer's dongles, is already running: the install set it up, and on Linux also stopped Linux claiming the dongle as a TV tuner. If the dongle was plugged in during the install, unplug it and plug it in again.
2. Set up the dongle:
    1. Go to **Settings › App Settings › ACCESS › SDR Manager Password**, type a password of 8 characters or more twice, and click **SAVE PASSWORD**.
    2. Go to **Settings › SDR**. Under **SENTINEL HOSTS › This machine**, click the pencil beside your dongle.
    3. Type a **NAME**, leave **OUTPUT PORT** as it is, and click **APPLY CHANGES**.
    4. Check that the switch beside the dongle is on. A new dongle starts switched on; if yours is off, click the switch, then **APPLY CHANGES** again.
3. Click **ADD** beside the dongle, close Settings and open **SDR**.

**You should see:** **CONNECTED** at the top of the radio panel, and the waterfall moving. If the dongle isn't listed, run `sentinel-suite doctor`.

A dongle on Windows needs a second computer: follow [SDR Manager only](https://github.com/barrygee/sentinel-platform/blob/main/docs/getting-started/sdr-manager-only.md) on that computer, then add it here.

**If another Sentinel app on this computer already looks after the dongles,** set the dongle up there instead, then add that app's SDR Manager here: press **+ ADD A NEW SENTINEL HOST** in **Settings › SDR**, and give `127.0.0.1`, port 8000 and its password. The [README](https://github.com/barrygee/sentinel-suite#your-dongles) has the details.

## 8. See aircraft (optional)

Aircraft come from your own radio: you need a dongle set up in step 7, with an aerial that hears 1090 MHz. A dongle can listen to only one thing at a time, so use one for aircraft and another for listening in **SDR**.

1. In **Settings**, go to **AIR › ADS-B SDR**, choose the dongle, then click **APPLY CHANGES**.
2. Open **AIR**.

**You should see:** aircraft on the map as their signals are heard. If you already run readsb or tar1090 on another computer, point Sentinel Suite at it instead ([`ADSB_OFFGRID_URL`](https://github.com/barrygee/sentinel-platform/blob/main/docs/configuration.md#data-sources)). The map still stays covered until you choose an ADS-B SDR in Settings.

## 9. See ships (optional)

Ships come from your own radio: you need a dongle set up in step 7, with an aerial that hears marine VHF (162 MHz).

1. In **Settings**, go to **SEA › AIS SDR**, choose the dongle, then click **APPLY CHANGES**.
2. Open **SEA**.

**You should see:** ships on the map as their signals are heard. Near the coast that takes a few minutes.

## 10. Set up Comms (optional)

Comms shows radio repeaters and APRS stations. It is switched on from the start: open **COMMS** in the menu at the top.

APRS stations come from your own radio: you need a dongle set up in step 7. Choose it under **Settings › COMMS › APRS › APRS SDR**, then click **APPLY CHANGES**. If you already run a KISS TNC such as Direwolf on your network, put its address under **KISS TNC** instead. Repeaters need neither: the UK list is built in. To get the newest list, press **UPDATE NOW** under **Settings › COMMS › REPEATERS** while you have internet.

Click an APRS station to see how its last packet reached you: the map plays the packet's way from the station through each digipeater to your receiver, and **ROUTE** in the panel names them. Packets also move across the map like this as they are heard. A dashed line means part of the way isn't known, or the packet came through a gateway. **RECEIVER RANGE**, under the search box, shows how many stations you hear direct and how far away the furthest are. Both need your receiver's location.

If you have a MeshCore companion radio, Comms can show the mesh it hears. Disconnect the radio from your phone, then open **Settings › COMMS › MESHCORE › Companion Radio**, click **+ ADD A COMPANION RADIO** and **SCAN**, choose your radio, and click **APPLY CHANGES**. [Connecting a MeshCore radio](https://github.com/barrygee/sentinel-platform/blob/main/docs/meshcore-radio.md) covers the PIN, permissions, USB and transmitting messages.

To draw a coordinate grid on the map, press the **Map layers** button on the right, then **GRID**, and choose **MH** (Maidenhead) or **BNG** (British National Grid, GB only). One grid shows at a time; press it again to turn it off. If your location is set, your square is shaded, and pointing at a grid's button shows your reference in it.

## Everyday use

On Linux, starting and stopping need `sudo`; on a Mac, leave it out.

| To               | Run                                                     |
| ---------------- | ------------------------------------------------------- |
| Start Sentinel Suite   | `sudo sentinel-suite start`                                   |
| Stop Sentinel Suite    | `sudo sentinel-suite stop` (your settings are kept)           |
| Update Sentinel Suite  | `sentinel-suite update`                                       |
| See what's wrong | `sentinel-suite status`, then `sentinel-suite doctor`               |
| Read the logs    | `sentinel-suite logs`                                         |
