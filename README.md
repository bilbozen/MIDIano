# Midiano

## A JavaScript MIDI-Player/ Piano-learning webapp

### [Try out here](https://midiano.com/)

Midiano is a free Piano-learning webapp that runs on any device with a modern browser.
Open any MIDI-File and Midiano shows you the notes as falling bars over a piano as well as the corresponding sheet music.
Connect a MIDI-Keyboard to get instant feedback if you hit the correct notes.
You can also use the keyboard as output device to play the MIDI-Files on your keyboard. 




![Screenshot](/screenShotNew.png)


I have continued development of Midiano in a private repository. This repository serves as a place for bug reports or feature requests.

I will keep the (outdated) code in this repository public though, in case someone is interested in looking at or tinkering with it. However please note that it is not open source.

The current version of the app can be accessed at [Midiano.com](https://midiano.com/). 

#### Browser Support :

It runs on any browser (and device) that supports the <a href='https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API#browser_compatibility'>WebAudioAPI</a> (Full support apart from Internet Explorer). 

To connect a MIDI-Keyboard the browser also needs to support the <a href='https://developer.mozilla.org/en-US/docs/Web/API/MIDIAccess#browser_compatibility'>WebMIDIAPI</a> (Currently only Chrome and Edge).


#### Features :

- Plays MIDI and MusicXML files (.mid, .musicxml, .mxl), with a searchable song library stored in the browser
- Practice: wait for the correct notes, loop a section and use a metronome right from the toolbar, change speed and key, mute or hide tracks
- Scored Mode, Free Mode (play and record) and Pitch Practice
- Drag the falling notes or use the mouse wheel to move through the song
- Input from the piano on the screen (several fingers), the computer keyboard or a MIDI keyboard; output to MIDI devices
- Sheet music with cursor, note names, chords and suggested or own fingerings; print or save as PDF
- Customizable tracks, colors, particles, background, equalizer and hotkeys
- 3 different soundfonts from https://github.com/gleitz/midi-js-soundfonts
- Can be installed on the home screen, songs and instruments can be saved for offline use
- Export and import of songs and settings

#### Run it on a PC :

1. Download this folder (Code > Download ZIP) and extract it.
2. Windows: double-click `start-windows.bat` and keep the window that opens. Mac or Linux: run `python3 -m http.server 8123` in the folder and open http://localhost:8123 in Chrome.
3. Connect the MIDI keyboard, click "MIDI Keyboard" in the menu and allow the access. Use Chrome or Edge.

#### Development :

There is no build step. Serve the folder with any web server, for example:

```
python3 -m http.server 8000
```

Run the tests with `node --test tests/*.mjs`.

New files have to be added to `js/data/appFiles.json`, otherwise they are missing offline.

#### Libraries used:

- pickr - Color Picker - https://github.com/Simonwep/pickr
- Bootstrap (only the base styles)
- Lucide for the icons - https://lucide.dev
- VexFlow for sheet music rendering - https://github.com/0xfe/vexflow
