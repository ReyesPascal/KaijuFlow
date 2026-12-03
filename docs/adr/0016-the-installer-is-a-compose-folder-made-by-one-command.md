# The Installer is a compose folder made by one copied command

The Installer is one line the owner copies from a Version's Release page into a terminal, once. It makes `~/kaijuflow`, holding KaijuFlow's own compose file (KaijuFlow and AltMount, both pinned to the Version) and the settings of both, picks a free port (1337 when free) and says which, starts KaijuFlow, and adds a KaijuFlow icon. It uses the Docker already on the laptop and never installs or changes it. A second line removes KaijuFlow and keeps the folder. Decided by the owner on 2026-12-03 in the grilling of #490 ("I already have Docker. Gonna mess it up. What if I wanted it to be automatically installed into a compose file", "I don't really want to deal with an app center"; then "A" of four ways to do it). Record: `grill-installer-490.md` in the notes repo.

## Why

The research for #485 recommended a `.deb` file: a double-click opens Ubuntu's App Center, nothing is typed, and the package brings Docker with it. The owner turned it down: the other laptop already has Docker, which a package that depends on Docker could disturb, and the owner does not want the App Center. Of the compose ways, pasting the file into a tool like Portainer needs such a tool on the laptop, and adding KaijuFlow's containers into a compose file of the owner's own was out, because an install or an update would rewrite part of a file that is not KaijuFlow's. KaijuFlow's own folder keeps the file the Updater (#491) changes KaijuFlow's alone.

## Consequences

- The Beta's bar on map #484 and the glossary's "Installer" say "one command copied from the Release page, once" instead of "no terminal".
- Starting with the laptop rests on Docker starting at boot and the containers' restart setting; the command checks the first and says so when it is off, without changing it.
- The TV reaches KaijuFlow at the laptop's address over plain `http://` (the owner: the TV took the plain link before); KaijuFlow warns when the laptop's address no longer matches the TV's link. The secure link comes after the Beta.
- A `.deb`, or any no-terminal Installer, can come back after the Beta if strangers need one.
- The Installer also sets up the Updater's helper service, its one piece outside `~/kaijuflow`, and the removal line removes it (ADR 0017, #491).
