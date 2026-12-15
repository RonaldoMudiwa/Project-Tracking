# How a movement becomes a review marker

## What survived the first experiments

The original analysis used timestamped video frames, JavaScript pixel scans, a weighted valley detector, visual review and manual reasoning about a QWERTY layout. The two camera views needed different measurements. The first trial tracked the highest visible point of each thumb. The second used the gap between the phone and the tip as well as thumb height. The original frame controls were built from cropped WebP images and measured points.

The two original templates are preserved in `reference/first.fragment` and `reference/second.fragment`. The second contour scan was recovered from the earlier session and reformatted in `reference/tips.js`, using the final red and green cutoffs of 165 and 86 to suppress a bright zip. The original dip detector is adapted in `src/analysis.js`. The session-specific phone locator, initial exploration and image decoder were not available as a complete program. The current tracker and input adapters replace those steps. This version runs offline and needs no hosted analysis tools.

## Rebuilt pipeline

1. **Decode.** The browser seeks to a point a quarter of a frame inside each requested time bin, labels the sample by the bin start and can scale the longest side down to 960 px. The CLI uses FFmpeg to stream RGBA and ffprobe to obtain the best available presentation timestamp for every video frame. Times start at zero. Frame numbers start at one.
2. **Register.** A line marked on the first frame defines a phone width of 240 units. A strip of luminance samples below it provides a template. Three search passes estimate translation and rotation relative to the previous pose. The width stays fixed. A mean clipped brightness error above 30 hides the markers. Watch for drift after a tilt, zoom or change of grip.
3. **Measure.** Coordinates run rightwards in the image and upwards from the case. Scan warm-coloured pixels in a band above the case. The default heuristic requires R > 115, G ≥ 55 and R − B > 40. A low-density strip near the centre separates the thumbs. Ignore narrow specks and small regions. Use the upper contour for height and the mean of the five lowest visible points near the tip for depth. Tip position includes a 15-unit offset towards the palm. The visible lower limit is two units above the case. A hidden tip can produce the same reading as contact.
4. **Find dips.** Smooth height with weights 1, 2, 1, omitting missing samples. For each valley, find the peaks before and after it, stopping at a missing value or lower valley. At 30 fps the search window is seven frames on each side for tips and ten for tops. Scale the window using average frame rate. The score is the smaller of the fall and recovery. The default threshold is five units. It is a distance, never a probability.
5. **Review.** Flag opposite-hand dips within one frame as paired movement. In tip mode also flag a possible hover if the three samples centred on the dip never come within 3.2 units of the phone. A reviewer can include these or mark missed movements. The first pilot excluded a paired dip at frame 78. The second run flags possible hovers around frames 65 and 103.
6. **Interpret.** In a frontal, unmirrored view, the typist's right thumb appears on the left. The column guide projects a lateral offset onto a centred QWERTY keyboard with an assumed 19.2-unit key pitch. Row offsets are 0, 0.5 and 1.5 keys. Row depth, Shift, space, language, autocorrect and the hidden touch point remain unknown. Hide column hints in tops mode. Previously, reading the last three letters as a complete word led to a wrong word boundary.
7. **Evaluate.** Compare a guess recorded before the reveal with the typist's answer. Edit distance counts insertions, deletions and substitutions, including spaces and case. A guessed fragment should be recorded as a fragment. Avoid assessing the detector by counting characters alone.

The colour thresholds need further testing across skin tones, clothing, lighting and camera exposure. A warm wall, sleeve or zip can affect the mask. If the case moves rapidly, changes apparent size or leaves the picture, re-record or recalibrate rather than trusting the numbers.

## Data formats

Each `thumbtrace-1` session has `fps`, `mode` and `frames`. Every frame stores time in seconds, four edge coordinates, a template mismatch value, and `R` and `L` objects or null. Each hand has marker coordinates `x,y` in image pixels and phone-relative `tip,height,depth` in normalised units. In camera coordinates a negative unmirrored tip is on the typist's right. Mirrored inputs reverse the sign for interpretation.

The CLI writes candidate and flagged `events`. The browser recomputes events from the frames, then applies `review` records for kept, excluded or manually marked movements. A trace is a numeric diagram, separate from the images. The CLI CSV includes all events. The browser CSV includes only kept events. Start and end mark the surrounding peaks.

Original replays use a different format. Each point record stores four edge endpoint coordinates followed by the right and left markers. Coordinates belong to the WebP crop, not the whole recording. The third value of a marker is height in trial one and gap in trial two. Use the replay builder directly on the supplied private folders.

```sh
node scripts/replay.js first ../ThumbTrace-Private/first/original private-first.local.html
node scripts/replay.js second ../ThumbTrace-Private/second/original private-second.local.html
```

The builder embeds cropped frames and produces a private HTML file. Its offline wrapper supplies styles and arrow glyphs. Never commit a generated replay. The CLI and the browser do not need the historical measurements to analyse a new clip.

