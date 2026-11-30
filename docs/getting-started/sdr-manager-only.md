# Getting started: SDR Manager only

SDR Manager only is a small Sentinel for a computer with RTL-SDR dongles plugged in, such as a Raspberry Pi by the antenna or a spare Mac. It has no maps: it looks after the dongles and shares them with your main Sentinel, where you listen to them. This guide takes you from nothing to a shared dongle, one step at a time.

You need:

- A Linux computer, a Raspberry Pi 4 or 5, or a Mac. Windows can't run SDR Manager.
- An RTL-SDR dongle and antenna. With more than one dongle on a Pi, use a powered USB hub.
- An internet connection for the first start.
- A main Sentinel on the same network, set up with the **Full Sentinel** tab, to listen from.

## 1. Prepare the computer

**On Linux or a Raspberry Pi:**

1. Install Docker Engine from [docs.docker.com/engine/install](https://docs.docker.com/engine/install/), and Git (`sudo apt install git` on a Pi).
2. Let yourself use Docker without `sudo`, then log out and back in:

   ```bash
   sudo usermod -aG docker "$USER"
   ```

3. Stop Linux claiming the dongle as a TV tuner, and give USB enough buffer:

   ```bash
   echo 'blacklist dvb_usb_rtl28xxu' | sudo tee /etc/modprobe.d/blacklist-rtl-sdr.conf
   sudo modprobe -r dvb_usb_rtl28xxu
   echo 0 | sudo tee /sys/module/usbcore/parameters/usbfs_memory_mb
   ```

**On a Mac:**

1. Install **Docker Desktop** from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/), open it, and wait until it says **Engine running**.
2. Install Homebrew from [brew.sh](https://brew.sh), then the dongle's programs:

   ```bash
   brew install librtlsdr uv git
   ```

**You should see:** a version number when you run `docker compose version`.

## 2. Check the dongle

Plug the dongle in. On a Mac, run `rtl_test -t`. On Linux, run `lsusb`.

**You should see:** `Found 1 device(s)` on a Mac, or a line naming `RTL2838` (or `Realtek`) on Linux. If not, try another USB port.

## 3. Download Sentinel

```bash
git clone https://github.com/barrygee/Sentinel.git
cd Sentinel
cp .env.example .env
```

**You should see:** `Receiving objects: 100%`. Run every command from here on inside the `Sentinel` folder.

## 4. Choose SDR Manager only

Open `.env` in a text editor (`nano .env` on a Pi, `open -e .env` on a Mac) and set these lines:

| Computer              | Lines in `.env`                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Linux or Raspberry Pi | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `COMPOSE_PROFILES=sdr-manager-local` |
| Mac                   | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `SDR_MANAGER_LOCAL_NATIVE=1`         |

`COMPOSE_FILE` is already in the file with a `#` in front: delete the `#` and the space after it. Save the file.

## 5. Start it

```bash
docker compose up --build -d --remove-orphans
```

The first start takes about 10 minutes (longer on a Pi).

**On a Mac only**, also start SDR Manager, which then starts by itself each time you log in:

```bash
uv run --project backend sdr-manager-local install
uv run --project backend sdr-manager-local status
```

**You should see:** containers ending `Started` or `Healthy`. On a Mac, `status` ends with `Everything looks right.` If it shows a ✗, do what its **Fix:** line says and run `status` again.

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

| To                       | Run, in the `Sentinel` folder                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Start it                 | `docker compose up -d`                                                                          |
| Stop it                  | `docker compose down` (your settings are kept)                                                  |
| Update it                | `git pull`, then `docker compose up --build -d` (Mac: then `uv run --project backend sdr-manager-local install`) |
| Switch to full Sentinel  | Put the `#` back in front of `COMPOSE_FILE` in `.env`, then `docker compose up -d --remove-orphans` |

If the page says **SDR MANAGER IS NOT RUNNING**: on Linux, check `COMPOSE_PROFILES=sdr-manager-local` is in `.env` and run `docker compose up -d`; on a Mac, run `uv run --project backend sdr-manager-local status` and follow its **Fix:** lines. Then reload the page.
