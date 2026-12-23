# Shura Break

A 3D anime arena fighter that runs in the browser. Two fighters, combos, parries, beam clashes, awakenings and ultimates.

## Play

Open **https://maytheforceheed67.github.io/AURAFIGHTING/** and pick **Fight the CPU**, or **Online 1v1** to find an opponent or get a link to send to a friend.

## How online play works

- The two devices connect straight to each other (WebRTC). [PeerJS](https://peerjs.com) only introduces them.
- Each device runs the whole fight and sends only button presses. Late presses are guessed, then corrected by rewinding (`js/roll.js`).

- **Find a match** goes through the small server in `server/`: it pairs players, hears the result from both of them and keeps the ranking in Postgres. `render.yaml` describes how it is hosted.

## Run it on your own computer

Serve this folder with any static web server, for example `python3 -m http.server`, and open the address it prints.

Libraries in `vendor/`: three.js and PeerJS, both MIT licensed.
