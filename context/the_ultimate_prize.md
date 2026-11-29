**Level 10: The Ouroboros Trophy**

A single downloaded image file (`trophy.png`) that is simultaneously **the prize, the machine, and the vault**—and requires all 9 previous answers to unlock *itself*.

---

## The Player's Journey

1. **The Decoy Ending (`.png`)**
* Reaching Level 10 shows a celebratory screen with a single downloadable file, **`trophy.png`**, and one locked input box at the bottom.
* Opening `trophy.png` displays a trophy with **9 tiny emblems** around its base (representing Levels 1–9) and a short inscription: *"One vessel, three faces. The key to the vault is the road you walked."*


2. **The Locked Vault (`.zip`)**
* Curious players inspect the file or rename `trophy.png` → `trophy.zip`.
* It opens natively as a valid archive containing `crown.txt`—but it is **AES-256 password-protected**. They have the vault, but not the key.


3. **The 9-Key Machine (`.html`)**
* Renaming the exact same `trophy.png` → `trophy.html` and opening it in a browser launches a **self-contained, offline 9-Key Machine** embedded inside the file.
* The interface has 9 slots corresponding to Levels 1–9. When the player enters all 9 of their previous passwords in order, the machine hashes them together (e.g., `SHA-256(L1 + L2 + ... + L9)`) and outputs a 16-character **Vault Key**.


4. **The Payoff**
* The player takes that Vault Key, feeds it back into `trophy.zip` (the *exact same file*), and extracts `crown.txt`—revealing the true final password that wins the race.



---

## Why It's Un-Cheesable

Even if a player opens `trophy.png` in a text editor or hits **View Source** on the HTML layer:

* **The final password is never in the HTML/JS.** It only exists encrypted inside the `.zip` payload.
* **The 9 previous answers are never stored in plaintext** inside the HTML either—the JS simply normalizes and hashes whatever the player types to derive the ZIP password. If even one of the 9 answers is wrong, the derived key won't unzip `crown.txt`.

---

## The Byte Architecture (How to Build It)

This 3-way polyglot (`PNG` + `HTML` + `ZIP`) works natively across every OS, browser, and archive tool without hacks because each parser reads a different part of the file:

```text
┌──────────────────────────────────────────────────────────┐
│  1. VALID PNG (Header \x89PNG ... IDAT ... IEND)         │  <- Image viewers stop at IEND
├──────────────────────────────────────────────────────────┤
│  2. HTML/JS 9-KEY MACHINE                                │  <- Browsers render this & wipe
│     <script>document.body.innerHTML = `...`</script>     │     the raw PNG bytes on load
├──────────────────────────────────────────────────────────┤
│  3. ENCRYPTED ZIP ARCHIVE (contains crown.txt)           │  <- Unzippers read backwards
│     ... PK\x05\x06 (End of Central Directory at EOF)     │     from the End of File
└──────────────────────────────────────────────────────────┘

```

### Build Script (Python)

You can generate the entire Level 10 file in one shot:

1. **Compute the ZIP password** from your 9 canonical level answers:
```python
import hashlib
answers = ["ANS1", "ANS2", "ANS3", "ANS4", "ANS5", "ANS6", "ANS7", "ANS8", "ANS9"]
zip_key = hashlib.sha256("|".join(a.strip().upper() for a in answers).encode()).hexdigest()[:16]

```


2. **Create an encrypted `vault.zip**` containing `crown.txt` using `zip_key` (e.g., via `pyzipper` with AES-256 or `zip -P`).
3. **Concatenate the three payloads** into `trophy.png`:
```python
with open("trophy_base.png", "rb") as f: png_bytes = f.read()
with open("machine.html", "rb") as f: html_bytes = f.read()
with open("vault.zip", "rb") as f: zip_bytes = f.read()

with open("trophy.png", "wb") as out:
    out.write(png_bytes + b"\n<!--\n-->\n" + html_bytes + b"\n<!--\n" + zip_bytes)

```


*(Wrapping the trailing ZIP bytes in an unclosed `<!--` comment keeps the browser from rendering binary gibberish below your HTML app, while `<script>` at the top of `machine.html` clears the leading PNG bytes from `document.body`.)*

---

## One Extra Polish Detail

In the `machine.html` UI, don't just show 9 generic text boxes—give each slot a **live mini-icon** matching the 9 levels (a glider for Game of Life, a neural node, a 3D cube, a waveform, Morse dots, a quill, a DNA helix, a QR square, and a fractal/chess queen). When a player realizes the trophy they just downloaded is literally a functioning machine that demands their entire journey to unlock itself, it lands as a true finale.