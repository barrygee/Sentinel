# Getting started: SDR Manager only

SDR Manager only is a small Sentinel for a computer with RTL-SDR dongles plugged in, such as a Raspberry Pi by the antenna or a spare Mac. It has no maps: it looks after the dongles and shares them with your main Sentinel, where you listen to them. This guide takes you from nothing to a shared dongle, one step at a time.

You need:

- A Linux computer (Debian, Ubuntu, or Raspberry Pi OS 64-bit on a Raspberry Pi 4 or 5) or a Mac with Apple Silicon. Windows can't run SDR Manager.
- An RTL-SDR dongle and antenna. With more than one dongle on a Pi, use a powered USB hub.
- An internet connection for the install.
- A main Sentinel on the same network, set up with the **Sentinel** tab, to listen from.

## 1. Prepare the computer

**On Linux or a Raspberry Pi**, install Git:

```bash
sudo apt install git
```

**On a Mac**, open the **Terminal** app, install Homebrew from [brew.sh](https://brew.sh), then Git:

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

## 3. Install it

SDR Manager only needs no decoders, so leave them out:

```bash
./install.sh --decoders none
```

Run it as yourself, not with `sudo`: it asks for your password when a step needs it. On Linux it also stops Linux claiming the dongle as a TV tuner and gives USB enough buffer.

**You should see:** the install end without an error, and `sentinel status` show each part running.

## 4. Choose SDR Manager only

Open Sentinel's settings file (on a Mac, leave out `sudo`):

```bash
sudo sentinel config edit
```

Add this line at the end, then save the file and close the editor:

```
SENTINEL_MODE=sdr-manager-local-only
```

The editor is `vi` unless you set another: in `vi`, press **G**, then **o**, type the line, press **Esc**, then type `:wq` and press **Return**. Then apply it:

```bash
sudo sentinel restart
```

## 5. Check the dongle

Plug the dongle in. If it was plugged in during the install, unplug it and plug it in again. Then run:

```bash
sentinel doctor
```

**You should see:** every line ticked, ending `Everything looks right.` If it shows a ✗, do what its **Fix:** line says and run `sentinel doctor` again.

## 6. Open SDR Manager

Open **http://\<this computer's IP address\>:8080** in a browser, such as `http://192.168.1.30:8080`. On the computer itself, `http://localhost:8080` works too.

**You should see:** **Settings › SDR Manager**, with your dongle listed under **SDRs on This Machine** and a notice asking for a password.

## 7. Set a password

1. Further down the page, open **ACCESS › SDR Manager Password** by clicking its title.
2. Type a password of 8 characters or more in **NEW PASSWORD**, and again in **REPEAT IT**.
3. Click **SAVE PASSWORD**.

**You should see:** "Last changed" and the time. Keep the password: your main Sentinel needs it.

## 8. Name this computer and set its location

1. Open **NAME & LOCATION**.
2. Type a **Machine Name**, such as `Loft Pi`.
3. Under **Location**, type the latitude and longitude of the antenna.
4. Click **APPLY CHANGES**.

**You should see:** the "location is not set" notice gone.

## 9. Switch on the dongle

1. Under **SDRs on This Machine**, click the pencil beside the dongle.
2. Type a **NAME**, such as `Loft RTL-SDR`. Leave **OUTPUT PORT** as it is.
3. Under **VISIBILITY**, click **PUBLIC**, so your main Sentinel can use it.
4. Click **APPLY CHANGES**. It shows **READY**.
5. Click the switch beside the dongle, then **APPLY CHANGES** again.

**You should see:** **STREAMING** beside the dongle, with a green dot. Do the same for each dongle.

## 10. Listen from your main Sentinel

On your **main** Sentinel:

1. Open **Settings › SDR** and click **+ ADD A NEW SENTINEL HOST**.
2. Type this computer's **IP ADDRESS**, a **LABEL**, port `8000` and the **SDR MANAGER PASSWORD** from step 7, then click **ADD**.
3. Check the **FINGERPRINT** shown matches the one on this computer's **ACCESS › Secure Connection (HTTPS)**, then click **TRUST AND ADD**.
4. Under **SENTINEL HOSTS**, click **ADD** beside each dongle you want to listen to.
5. Close Settings and open **SDR**.

**You should see:** **CONNECTED** at the top of the radio panel, and the waterfall moving.

## Everyday use

On Linux, starting, stopping and changing settings need `sudo`; on a Mac, leave it out.

| To                      | Run                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Start it                | `sudo sentinel start`                                                                   |
| Stop it                 | `sudo sentinel stop` (your settings are kept)                                           |
| Update it               | `sentinel update`                                                                       |
| Switch to full Sentinel | `sudo sentinel config edit`, delete the `SENTINEL_MODE` line, then `sudo sentinel restart` |

If the page says **SDR MANAGER IS NOT RUNNING**, run `sentinel status`, then `sentinel doctor`, and follow its **Fix:** lines. Then reload the page.

## Running it in Docker

Docker still works. Use it instead of steps 1 to 5, then carry on from step 6.

1. **On Linux or a Pi:** install Docker Engine from [docs.docker.com/engine/install](https://docs.docker.com/engine/install/) and Git, then let yourself use Docker without `sudo` (`sudo usermod -aG docker "$USER"`) and log out and back in. Stop Linux claiming the dongle, and give USB enough buffer:

    ```bash
    echo 'blacklist dvb_usb_rtl28xxu' | sudo tee /etc/modprobe.d/blacklist-rtl-sdr.conf
    sudo modprobe -r dvb_usb_rtl28xxu
    echo 0 | sudo tee /sys/module/usbcore/parameters/usbfs_memory_mb
    ```

    **On a Mac:** install **Docker Desktop** from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/), then `brew install librtlsdr uv git`.

2. Download Sentinel:

    ```bash
    git clone https://github.com/barrygee/Sentinel.git
    cd Sentinel
    cp .env.example .env
    ```

3. Open `.env` and set these lines. `COMPOSE_FILE` is already in the file with a `#` in front: delete the `#` and the space after it.

    | Computer              | Lines in `.env`                                                                              |
    | --------------------- | -------------------------------------------------------------------------------------------- |
    | Linux or Raspberry Pi | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `COMPOSE_PROFILES=sdr-manager-local` |
    | Mac                   | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `SDR_MANAGER_LOCAL_NATIVE=1`         |

4. Start it with `docker compose up --build -d --remove-orphans`. The first start takes about 10 minutes (longer on a Pi). **On a Mac only**, also start SDR Manager, which then starts by itself each time you log in:

    ```bash
    uv run --project backend sdr-manager-local install
    uv run --project backend sdr-manager-local status
    ```

| To                      | Run, in the `Sentinel` folder                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| Start it                | `docker compose up -d`                                                                                         |
| Stop it                 | `docker compose down` (your settings are kept)                                                                 |
| Update it               | `git pull`, then `docker compose up --build -d` (Mac: then `uv run --project backend sdr-manager-local install`) |
| Switch to full Sentinel | Put the `#` back in front of `COMPOSE_FILE` in `.env`, then `docker compose up -d --remove-orphans`            |

If the page says **SDR MANAGER IS NOT RUNNING** in Docker: on Linux, check `COMPOSE_PROFILES=sdr-manager-local` is in `.env` and run `docker compose up -d`; on a Mac, run `uv run --project backend sdr-manager-local status` and follow its **Fix:** lines. Then reload the page.

To move from Docker to the native install, see [Moving from Docker](https://github.com/barrygee/Sentinel/blob/main/docs/native-install.md#moving-from-docker).
