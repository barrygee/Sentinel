# Getting started: Sentinel

Sentinel shows aircraft, satellites, ships, radio repeaters and your own radios on live maps. This guide takes you from nothing to a running Sentinel, one step at a time. Do each step in order, and check you see what it says before going on.

You need:

- A computer running macOS, Windows or Linux (a Raspberry Pi 4 or 5 works too).
- An internet connection for the first start.
- Optional: an RTL-SDR dongle and antenna, to listen to radio.


## MacOS

### Prerequisites

You will need the following tools installed in your OS before continuing:

- Brew
- Docker
- Git
- uv


## Install Brew

In Terminal, run:

```
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```


## Install Docker

1. Install **Docker Desktop** from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/).
3. Open Docker Desktop and wait until it says **Engine running**.


## Install Git

In Terminal, run:

```
 brew install git
```


## Install uv
1. In terminal, run:

```
brew install uv
```

## Confirm the prerequisites have been installed
**You should see:** a version number when you run each of these in a terminal:

```bash
brew --version
docker compose version
git --version
uv --version
```

## 2. Download Sentinel

```bash
git clone https://github.com/barrygee/Sentinel.git
cd Sentinel
cp .env.example .env
```

## 3. Update .env

Tell Sentinel the dongle is plugged into this computer. 
Open `.env` in a text editor and set:

```
SDR_MANAGER_LOCAL_NATIVE=0
```

to

```
SDR_MANAGER_LOCAL_NATIVE=1
```


## 4. Enable host USB device discovery within Docker

In Terminal, run:

```
uv run --project backend sdr-manager-local install
```

then run:
```
uv run --project backend sdr-manager-local status
```

**You should see:** `Receiving objects: 100%`. Run every command from here on inside the `Sentinel` folder.


## 5. Start Sentinel

In Terminal, run:

```
docker compose --profile all up --build -d
```

The first start builds Sentinel, which takes about 10 minutes. After that, starting takes seconds.

**You should see:** a list of containers ending `Started` or `Healthy`, and no line saying `Error`.



## 6. Open Sentinel

Open **http://localhost:8080** in your browser.

**You should see:** a map with live aircraft on it. Air needs nothing else.

From a phone or another computer, use this computer's IP address instead, such as `http://192.168.1.20:8080`.



## 7. Name this computer and set its location

1. Open **Settings**: the gear at the bottom right.
2. Go to **App Settings › NAME & LOCATION**. Click a card's title to open it.
3. Type a **Machine Name**, such as `Home`.
4. Under **Location**, type your latitude and longitude. To find them, right-click your home in Google Maps: the first line of the menu is the latitude, then the longitude.
5. Click **APPLY CHANGES**.

**You should see:** the maps centre on your location, and satellite passes are worked out for it.


## 8. Load the satellites

1. In **Settings**, go to **SPACE › Online Data Source**.
2. Pick a category, such as **Amateur radio**.
3. Click **UPDATE TLE**.

**You should see:** satellites moving on the **SPACE** map.


## 9. See ships

Ships come from AISStream, which needs a free key.

1. In **Settings**, go to **SEA › AIS Data API Key** and click **GET AIS API KEY**.
2. Sign in on the AISStream page that opens, and create a key.
3. Paste the key into **API KEY**, then click **APPLY CHANGES**.

**You should see:** ships on the **SEA** map within a minute.


## 10. Add a radio (optional)

Skip this step if you have no RTL-SDR dongle.

1. Tell Sentinel the dongle is plugged into this computer. Open `.env` in a text editor and set:
   - **Mac:** `SDR_MANAGER_LOCAL_NATIVE=1`
   - **Linux:** `COMPOSE_PROFILES=sdr-manager-local`

   A dongle on Windows needs a second computer: follow the **SDR Manager only** tab on that computer instead, then come back for step 6 below.
2. **Mac only:** install the dongle's programs, then start SDR Manager:

   ```bash
   brew install librtlsdr uv
   uv run --project backend sdr-manager-local install
   ```

   Don't have `brew`? Install Homebrew first from [brew.sh](https://brew.sh).
3. **Linux only:** stop Linux claiming the dongle as a TV tuner:

   ```bash
   echo 'blacklist dvb_usb_rtl28xxu' | sudo tee /etc/modprobe.d/blacklist-rtl-sdr.conf
   sudo modprobe -r dvb_usb_rtl28xxu
   ```

4. Restart Sentinel:

   ```bash
   docker compose up -d
   ```

5. Set up the dongle:
   1. Go to **Settings › App Settings › ACCESS › SDR Manager Password**, type a password of 8 characters or more twice, and click **SAVE PASSWORD**.
   2. Go to **Settings › SDR**. Under **SENTINEL HOSTS › This machine**, click the pencil beside your dongle.
   3. Type a **NAME**, leave **OUTPUT PORT** as it is, and click **APPLY CHANGES**.
   4. Click the switch beside the dongle, then **APPLY CHANGES** again. It shows **STREAMING**.
6. Click **ADD** beside the dongle, close Settings and open **SDR**.

**You should see:** **CONNECTED** at the top of the radio panel, and the waterfall moving.

## 11. Switch on Land (optional)

Land shows radio repeaters and APRS stations. It starts switched off.

1. In **Settings**, go to **App Settings › BACKUP › Sentinel Settings File** and click its title to open it.
2. Under `"land": {`, change `"enabled": false,` to `"enabled": true,`.
3. Click **APPLY CHANGES**.

**You should see:** **LAND** in the menu at the top. Reload the page if it doesn't appear.

Online, APRS stations come from the internet (APRS-IS) within 100 km of a centre you choose under **Settings › LAND › DATA SOURCES › APRS-IS Centre**: this machine (set its location first under **App Settings › NAME & LOCATION**) or one of your SDR hosts. Off grid, they come from a dongle: choose it under **Settings › LAND › DATA SOURCES › Off Grid APRS SDR**.

## Everyday use

| To                | Run, in the `Sentinel` folder                       |
| ----------------- | --------------------------------------------------- |
| Start Sentinel    | `docker compose up -d`                              |
| Stop Sentinel     | `docker compose down` (your settings are kept)      |
| Update Sentinel   | `git pull`, then `docker compose up --build -d`     |
| See what's wrong  | `docker compose ps`, then `docker compose logs app` |

On a Mac with a dongle, also run `uv run --project backend sdr-manager-local install` after an update, to restart SDR Manager on the new version.
