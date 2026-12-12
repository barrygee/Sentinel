# HTTPS

Open Sentinel over an encrypted connection, so what you type, passwords included, never crosses the network readable. Sentinel serves its page over HTTPS on port **8444** as well as plain HTTP on 8080.

## Features

- **Its own certificate:** issued by this Sentinel's certificate authority, made when it was installed. No account, no internet.
- **Trust once per device:** install the certificate authority on each phone, tablet or computer you open Sentinel on.
- **Everything works the same** over either address: the map, SDR audio, Settings.
- **SDR Manager only too:** a Pi set up as [SDR Manager only](getting-started/sdr-manager-only.md) serves its page over HTTPS the same way.

## Turn it on for your network

The certificate covers `localhost` and `127.0.0.1` from the start. To open Sentinel from other devices, name the addresses you open it by, in this line:

```
SENTINEL_WEB_HOSTNAMES=192.168.5.67,sentinel.local
```

**Installed with `./install.sh`:** add it to `sentinel.env` with `sudo sentinel config edit` (no `sudo` on macOS), then:

```bash
sudo sentinel restart
```

Sentinel issues the certificate again for the new names when it starts.

**In Docker:** add it to `.env`, then:

```bash
docker compose up -d
docker compose restart gateway
```

`up` issues the certificate again for the new names; the restart makes the gateway load it.

Either way, give the machine a fixed address on your router, or a browser warns again when it changes.

## Trust it on each device

1. On the device, open Sentinel at its plain address (`http://192.168.5.67:8080`), then **Settings › App Settings › ACCESS › Secure Connection (HTTPS)**.
2. **DOWNLOAD CERTIFICATE**, and install it as below.
3. **OPEN OVER HTTPS**, or go to `https://192.168.5.67:8444`.
4. Check the certificate your browser shows: issued by **Sentinel event bus CA**, with the fingerprint shown under **Certificate**.

| Device                     | Install the downloaded `sentinel-certificate-authority.crt`                                                                                                                                                    |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mac**                    | Follow [Mac, step by step](#mac-step-by-step) below                                                                                                                                                            |
| **iPhone, iPad**           | Download it in Safari, then **Settings › General › VPN & Device Management**, open it and **Install**. Then **Settings › General › About › Certificate Trust Settings** and switch on full trust for it        |
| **Android**                | **Settings › Security › More security settings › Encryption & credentials › Install a certificate › CA certificate**, then pick the file (the menu names differ between phones)                                |
| **Windows**                | Open it, **Install Certificate**, **Current User**, **Place all certificates in the following store**, **Trusted Root Certification Authorities**                                                              |
| **Linux, Raspberry Pi OS** | `sudo cp sentinel-certificate-authority.crt /usr/local/share/ca-certificates/ && sudo update-ca-certificates`. Chrome and Firefox keep their own list: import it in their certificate settings as an authority |

## Mac, step by step

Do these in order. Each step says what you should see; if you see something else, stop and check [Mac problems](#mac-problems).

**Don't double-click the downloaded file.** Keychain Access then tries to add it to whatever keychain is selected in its sidebar, and often fails with **Error: -25294**.

### 1. Download the certificate

In Safari or Chrome on the Mac, open Sentinel at its plain address (`http://192.168.5.67:8080`), go to **Settings › App Settings › ACCESS › Secure Connection (HTTPS)** and press **DOWNLOAD CERTIFICATE**. Leave that Settings page open: step 3 compares against it.

### 2. Open Terminal and find the file

Press **Cmd+Space**, type `Terminal` and press **Return**. Then copy this line, paste it into Terminal and press **Return**:

```sh
ls ~/Downloads/sentinel-certificate-authority*
```

You should see:

```text
/Users/you/Downloads/sentinel-certificate-authority.crt
```

If the name ends in something else, such as `sentinel-certificate-authority 2.crt` (you downloaded it more than once) or `.cer`, use that exact name in every command below, in quotes: `~/Downloads/"sentinel-certificate-authority 2.crt"`. If you see `No such file or directory`, the download went somewhere else: drag the file from Finder into `~/Downloads`, or download it again.

### 3. Check it is your Sentinel's certificate

```sh
openssl x509 -in ~/Downloads/sentinel-certificate-authority.crt -noout -subject -fingerprint -sha256
```

You should see two lines, like:

```text
subject=CN=Sentinel event bus CA
sha256 Fingerprint=8D:38:BF:12:EA:BA:0D:3B:…:4E:F9:1E:57
```

The fingerprint must match the one under **Certificate** on the Settings page, character for character. If it doesn't, don't install it: download it again from the right Sentinel.

### 4. Install and trust it

Pick **one**.

**A. Just you (recommended, no admin account needed)**

```sh
security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db ~/Downloads/sentinel-certificate-authority.crt
```

A macOS window asks for your Mac password (or Touch ID) to change certificate trust settings: enter it and press **Update Settings**. Back in Terminal, **no output means it worked**.

**B. Every user on this Mac (needs an admin account)**

```sh
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ~/Downloads/sentinel-certificate-authority.crt
```

Terminal shows `Password:`. Type your Mac password and press **Return**: **nothing appears while you type**, that's normal. No output afterwards means it worked.

Run `sudo` in the **Terminal app** itself. Tools that run commands for you without a terminal window, such as Claude Code's `!` prompt, fail with `sudo: a terminal is required to read the password`: use option A there instead.

### 5. Check the Mac trusts it

```sh
security verify-cert -c ~/Downloads/sentinel-certificate-authority.crt
```

You should see:

```text
...certificate verification successful.
```

### 6. Open Sentinel over HTTPS

Quit your browser completely with **Cmd+Q** (closing the window isn't enough), open it again and go to `https://192.168.5.67:8444`. There should be no warning, and clicking the padlock should show the certificate issued by **Sentinel event bus CA**.

**Firefox** keeps its own list, so also do: **Settings › Privacy & Security › Certificates › View Certificates › Authorities › Import**, pick the file, tick **Trust this CA to identify websites** and press **OK**.

### Without Terminal

1. Open **Keychain Access** (**Cmd+Space**, type `Keychain Access`). On newer macOS it opens the Passwords app: in its menu bar choose **Window › Keychain Access**, or open it from `/System/Library/CoreServices/Applications/Keychain Access.app`.
2. In the sidebar, click **login** (just you) or **System** (every user). Not **iCloud**, **Local Items** or **System Roots**.
3. **Drag** the `.crt` file from Finder into the list of certificates.
4. Double-click **Sentinel event bus CA**, open **Trust**, and set **When using this certificate** to **Always Trust**.
5. Close the window and enter your Mac password to save.
6. Carry on from step 6 above.

### Replace an old certificate

After a fresh install (or removing the Docker volumes), Sentinel makes a new certificate authority with the same name. Remove the old one first, then install the new one from step 1. Run whichever matches how you installed it; repeat until it says `Unable to delete certificate matching "Sentinel event bus CA"`, which means none are left:

```sh
security delete-certificate -c "Sentinel event bus CA" ~/Library/Keychains/login.keychain-db
sudo security delete-certificate -c "Sentinel event bus CA" /Library/Keychains/System.keychain
```

### Mac problems

| You see                                                                         | Do                                                                                                                                                          |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Error: -25294** in Keychain Access                                            | It tried a keychain that can't be written to (iCloud, Local Items, System Roots). Use step 4, or **Without Terminal** with **login** or **System** selected |
| `sudo: a terminal is required to read the password`                             | You ran `sudo` outside the Terminal app. Use option A, or run option B in Terminal                                                                          |
| `Sorry, try again.` after `sudo`                                                | Wrong password. Type your Mac login password; nothing shows while you type                                                                                  |
| `... is not in the sudoers file`                                                | Your account isn't an admin. Use option A                                                                                                                   |
| `Error reading file` or `No such file or directory`                             | The file name or folder is different. Repeat step 2 and use the exact name it shows                                                                         |
| `SecTrustSettingsSetTrustSettings: The authorization was canceled by the user.` | You cancelled the password window. Run step 4 again and enter your password                                                                                 |
| Step 5 says `CSSMERR_TP_NOT_TRUSTED`                                            | The trust didn't save. Run step 4 again                                                                                                                     |
| Still "Not secure" after step 6                                                 | Quit the browser with **Cmd+Q** and reopen it. In Firefox, also do the Firefox import                                                                       |

## Things to know

- **What you are trusting:** this Sentinel's certificate authority. Its private key never leaves the machine (the data folder's `credentials/certificate-authority/`, or in Docker the `service_credentials` volume), and nothing on the page hands it out.
- **Installed afresh, or removed the Docker volumes?** A new certificate authority is made on the next start. Install the new one on each device, and remove the old one. Moving from Docker with `sentinel import-docker` keeps the old one ([Moving from Docker](upgrading.md#moving-from-docker-to-the-native-install)).
- **Another port:** in Docker, set `SENTINEL_HTTPS_PORT` in `.env`, then `docker compose up -d`. A native install always uses 8444.
- **Plain HTTP stays:** port 8080 keeps working, for this machine and for devices that haven't installed the certificate yet.
- **Downloads over plain HTTP:** a browser can warn that a file "was loaded over an insecure connection". Over HTTPS it doesn't.

## If it's not working

| You see                                                                           | Do                                                                                                                    |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| "Your connection is not private" / "Not secure"                                   | The certificate authority isn't installed on this device, or not trusted: see the table above                         |
| The warning names the address, not the authority (`ERR_CERT_COMMON_NAME_INVALID`) | That address isn't in `SENTINEL_WEB_HOSTNAMES`. Add it, then `sudo sentinel restart` (Docker: `docker compose up -d && docker compose restart gateway`) |
| The HTTPS address doesn't answer                                                  | Port 8444 is blocked by a firewall, or the certificate could not be made: `sentinel doctor` says which (Docker: the gateway is from before HTTPS, run `docker compose up -d`) |
| Mac: **Error: -25294** when opening the certificate                               | Keychain Access tried a keychain that can't be written to. Follow [Mac, step by step](#mac-step-by-step)              |
| **Certificate** says "no certificate yet"                                         | Run `sudo sentinel start` (Docker: `docker compose up -d`): it makes the certificate authority                         |
