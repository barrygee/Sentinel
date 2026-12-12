# Getting started: Sentinel

Sentinel shows aircraft, satellites, ships, radio repeaters and your own radios on live maps. This guide takes you from nothing to a running Sentinel, one step at a time. Do each step in order, and check you see what it says before going on.

You need:

- A Linux computer (Debian, Ubuntu, or Raspberry Pi OS 64-bit on a Raspberry Pi 4 or 5) or a Mac with Apple Silicon. On Windows, follow **Running Sentinel in Docker** at the end of this guide instead.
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

## 2. Download Sentinel

```bash
sudo mkdir -p /opt/sentinel && sudo chown "$USER" /opt/sentinel
git clone https://github.com/barrygee/Sentinel.git /opt/sentinel
cd /opt/sentinel
```

**You should see:** `Receiving objects: 100%`. Run every command from here on inside the `/opt/sentinel` folder.

## 3. Install Sentinel

```bash
./install.sh
```

Run it as yourself, not with `sudo`: it asks for your password when a step needs it. It asks which radio decoders to build; press **Return** to take the default (APRS, AIS and ADS-B). The first install takes a while, as it builds them (longer on a Pi).

**You should see:** the install end without an error, and `sentinel status` show each part running. If anything is wrong, run `sentinel doctor` and do what its **Fix:** lines say.

Sentinel now starts by itself every time the computer starts (Linux) or you log in (Mac).

## 4. Open Sentinel

Open **http://localhost:8080** in your browser.

**You should see:** a map with live aircraft on it. Air needs nothing else.

From a phone or another computer, use this computer's IP address instead, such as `http://192.168.1.20:8080`.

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

**You should see:** satellites moving on the **SPACE** map.

## 7. See ships

Ships come from AISStream, which needs a free key.

1. In **Settings**, go to **SEA › AIS Data API Key** and click **GET AIS API KEY**.
2. Sign in on the AISStream page that opens, and create a key.
3. Paste the key into **API KEY**, then click **APPLY CHANGES**.

**You should see:** ships on the **SEA** map within a minute.

## 8. Add a radio (optional)

Skip this step if you have no RTL-SDR dongle.

1. Plug the dongle in. SDR Manager, which looks after this computer's dongles, is already running: the install set it up, and on Linux also stopped Linux claiming the dongle as a TV tuner. If the dongle was plugged in during the install, unplug it and plug it in again.
2. Set up the dongle:
    1. Go to **Settings › App Settings › ACCESS › SDR Manager Password**, type a password of 8 characters or more twice, and click **SAVE PASSWORD**.
    2. Go to **Settings › SDR**. Under **SENTINEL HOSTS › This machine**, click the pencil beside your dongle.
    3. Type a **NAME**, leave **OUTPUT PORT** as it is, and click **APPLY CHANGES**.
    4. Click the switch beside the dongle, then **APPLY CHANGES** again. It shows **STREAMING**.
3. Click **ADD** beside the dongle, close Settings and open **SDR**.

**You should see:** **CONNECTED** at the top of the radio panel, and the waterfall moving. If the dongle isn't listed, run `sentinel doctor`.

A dongle on Windows needs a second computer: follow the **SDR Manager only** tab on that computer instead, then add it here.

## 9. Switch on Land (optional)

Land shows radio repeaters and APRS stations. It starts switched off.

1. In **Settings**, go to **App Settings › CONFIGURATION › Sentinel Settings File** and click its title to open it.
2. Under `"land": {`, change `"enabled": false,` to `"enabled": true,`.
3. Click **APPLY CHANGES**.

**You should see:** **LAND** in the menu at the top. Reload the page if it doesn't appear.

Online, APRS stations come from the internet (APRS-IS) within 100 km of a centre you choose under **Settings › LAND › APRS › Range Origin**: this machine (set its location first under **App Settings › NAME & LOCATION**) or one of your SDR hosts. Off grid, they come from a dongle: choose it under **Settings › LAND › APRS › Off Grid APRS SDR**.

## Everyday use

On Linux, starting and stopping need `sudo`; on a Mac, leave it out.

| To               | Run                                                     |
| ---------------- | ------------------------------------------------------- |
| Start Sentinel   | `sudo sentinel start`                                   |
| Stop Sentinel    | `sudo sentinel stop` (your settings are kept)           |
| Update Sentinel  | `sentinel update`                                       |
| See what's wrong | `sentinel status`, then `sentinel doctor`               |
| Read the logs    | `sentinel logs`                                         |

## Running Sentinel in Docker

Docker still works, and is how to run Sentinel on Windows. Use it instead of steps 1 to 3, then carry on from step 4.

1. Install **Docker Desktop** from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) (on Linux, Docker Engine from [docs.docker.com/engine/install](https://docs.docker.com/engine/install/)), open it, and wait until it says **Engine running**. Install Git too.
2. Download Sentinel:

    ```bash
    git clone https://github.com/barrygee/Sentinel.git
    cd Sentinel
    cp .env.example .env
    ```

3. Start it:

    ```bash
    docker compose up --build -d
    ```

    The first start builds Sentinel, which takes about 10 minutes. **You should see:** a list of containers ending `Started` or `Healthy`, and no line saying `Error`.

For a dongle in Docker, open `.env` and set `COMPOSE_PROFILES=sdr-manager-local` on Linux, or `SDR_MANAGER_LOCAL_NATIVE=1` on a Mac. On Linux, also stop Linux claiming the dongle as a TV tuner:

```bash
echo 'blacklist dvb_usb_rtl28xxu' | sudo tee /etc/modprobe.d/blacklist-rtl-sdr.conf
sudo modprobe -r dvb_usb_rtl28xxu
```

On a Mac, Docker can't reach USB, so SDR Manager runs beside it:

```bash
brew install librtlsdr uv
uv run --project backend sdr-manager-local install
```

Then run `docker compose up -d` and set up the dongle as in step 8.

| To               | Run, in the `Sentinel` folder                       |
| ---------------- | --------------------------------------------------- |
| Start Sentinel   | `docker compose up -d`                              |
| Stop Sentinel    | `docker compose down` (your settings are kept)      |
| Update Sentinel  | `git pull`, then `docker compose up --build -d`     |
| See what's wrong | `docker compose ps`, then `docker compose logs app` |

On a Mac with a dongle, also run `uv run --project backend sdr-manager-local install` after an update, to restart SDR Manager on the new version.

To move from Docker to the native install, see [Moving from Docker](https://github.com/barrygee/Sentinel/blob/main/docs/native-install.md#moving-from-docker).
