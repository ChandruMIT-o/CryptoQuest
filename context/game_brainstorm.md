# Game Brainstorm — Initial Points

This is an online treasure hunt that I am building. Players can log in and join a race where each level is a puzzle, and solving one puzzle leads to the next. Logged-in players can also see other participants, which step they are currently on, and so on.

Each level will be unique and unlike anything anyone has ever created.

Let's start with 10 puzzles that get progressively harder.

1) **Let's start with baby steps — Game of Life**

You are given a set of initial points on a grid. Running Conway's Game of Life simulation with those points causes them to stabilize into a static, non-repeating pattern. Entering that pattern opens the first door.

2) **The Light-Cone Sky — Relativistic Simultaneity**

The screen renders an interactive 3D night sky of 1,440 stars that flicker chaotically over a 20-second loop, paired with a downloadable star catalog (`catalog.json`) listing each star's 3D coordinates $(x_k, y_k, z_k)$ in light-seconds and its exact observed flash timestamp $t_{\text{obs}, k}$.

- **The Red Herring:** Plotting the star positions in 2D or 3D looks like pure random noise (blocking the Level 3 3D-plot instinct). Watching the animation or sorting flashes chronologically also looks completely random—no letters ever form on screen at the same time.
- **The "Aha!" Moment:** Because the stars sit at vastly different distances $d_k = \sqrt{x_k^2 + y_k^2 + z_k^2}$ from the observer, light from distant stars arrives much later than light from nearby stars. A hidden subset of stars actually flashed simultaneously at a single true emission time $T^*$, while the remaining noise stars flashed at random times.
- **The Solve:** Reverse the light-cone delay for every star in the catalog:

$$t_{\text{emit}, k} = t_{\text{obs}, k} - \frac{d_k}{c}$$

Plotting a histogram of $t_{\text{emit}, k}$ reveals a massive spike at one exact timestamp $T^*$. Filtering out all background stars and projecting only the simultaneous $T^*$ stars onto the sky plane $(x_k / z_k, y_k / z_k)$ reveals the constellation spelling the passkey.

3) **3D Plot**

You are given a sequence of colors. Translating them into RGB values and plotting them in 3D space reveals a shape, which becomes the password for the next door.

4) **Audio Spectrogram Subtraction**

You are given an audio file with left and right channels. Visualizing each channel separately as a spectrogram and subtracting one from the other (left − right) reveals hidden text.

5) **Multi-Modal Morse Code**

A twist on the cliché: Morse code, but delivered across different modes. When strung together, the signals spell out a word.

Modes: Page blinking, cursor changes, beep sounds, `document.title` updates, a bouncing ball animation, and more.

6) **Poem**

A multi-paragraph poem where each paragraph omits a single character. Stringing those missing characters together spells out a word. (The poem itself, written in dense, abstract language, subtly instructs the player to do exactly this.)

7) **Molecular Biology: The Spliced Genome**

You are given a seemingly random genomic sequence of `A`, `T`, `C`, and `G` bases, which you must decode the same way a cell decodes DNA:

- Locate the start codon (`ATG`) and stop codon (`TAA`, `TAG`, or `TGA`).
- Identify and cut out the introns (non-coding "junk" segments marked by standard biological splice sites, typically beginning with `GT` and ending with `AG`).
- Stitch the remaining exons together and translate each 3-letter codon into its 1-letter amino acid code (biology uses 20 letters of the English alphabet—everything except B, J, O, U, X, and Z).

8) **Reed-Solomon Steganography**

The page shows a single, slightly messy-looking QR code.

- **The Red Herring:** Anyone who points their phone at it scans it instantly—and gets a decoy message like `"LOOK_CLOSER"` or `"THIS_IS_NOT_THE_PASSWORD"`.
- **The Mechanic:** QR codes use Reed-Solomon error correction, which allows a scanner to silently fix up to 30% of corrupted pixels (Level H) without ever telling the user.

You generate a clean Level H QR code for the decoy text, then deliberately flip specific modules (staying well under the 30% Reed-Solomon error-correction threshold) so that the flipped modules themselves form **a second, complete inner QR code** hidden inside the data region.

To solve it, the player has to generate a clean QR code of the exact same decoy text (same version, same mask, and same error-correction level) and XOR it against your QR code. The outer decoy QR vanishes, leaving only the error residual—a scannable inner QR code that reveals the real password.

9) **The Julia Grille — Optical Fractal Cipher & Forced Checkmate**

The screen presents a two-pane dynamical systems instrument: a blind complex plane ($c$-plane orbit radar) on the left, and a live Julia Set ($z_{n+1} = z_n^2 + c$) layered beneath a fixed `21×21` alphanumeric (`A–Z`, `0–9`) cipher grille on the right, accompanied by three target fractal silhouettes (*Douady Rabbit*, *Seahorse Spiral*, and *Cantor Dust*).

- **Stage 1 — Optical Fractal Alignment:** Steering $c$ across the blind complex plane morphs the live Julia Set in real time. Locking onto each of the three target silhouettes illuminates four resonant characters in the `21×21` grille: `F2F3`, `E7E5`, and `G2G4`.
- **The Red Herring:** The first two stages (`F2F3` and `E7E5`) look like hexadecimal chunks—until Stage III reveals `G2G4`, where `G` breaks hexadecimal.
- **The "Aha!" Moment:** Every odd character is a file (`A–H`) and every even character is a rank (`1–8`)—they are UCI chess coordinates (`1. f2f3 e7e5 2. g2g4`).
- **The Solve:** Playing those three moves on a board sets up Fool's Mate, leaving only one immediate winning checkmate move: **`D8H4`** (`Qh4#`), which unlocks the ninth door.

10) **The Ouroboros Trophy — Three-Way Polyglot Finale (`.png` + `.html` + `.zip`)**

Reaching the tenth and final chamber presents a celebratory screen with a single downloadable image file, **`trophy.png`**, and one final locked input box. That single file is simultaneously **the prize, the machine, and the vault**:

- **Face I — The Decoy Ending (`.png`):** Viewing `trophy.png` displays a monochrome halftone Ouroboros trophy surrounded by 9 miniature emblems (representing Levels 1–9) and the engraved inscription: *"One vessel, three faces. The key to the vault is the road you walked."*
- **Face II — The 9-Key Machine (`.html`):** Renaming `trophy.png` → `trophy.html` and opening it in a browser launches a self-contained offline 9-Key Machine embedded inside the file (with zero plaintext answers in its source). Entering all 9 previous passkeys in order hashes them via `SHA-256` into a 16-character **Vault Key**.
- **Face III — The Locked Vault (`.zip`):** Renaming the exact same `trophy.png` → `trophy.zip` opens it as a password-protected archive containing `crown.txt`. Unlocking `crown.txt` with the derived 16-character Vault Key reveals the final Gauntlet passphrase (**`SOVEREIGN`**).


