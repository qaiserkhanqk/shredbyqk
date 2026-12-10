# Speech-to-text and text-to-food comparison (paused 2026-12-10)

Status and next steps: `.claude/worktrees/AI-COMPARISON-2026-12-10.md` (outside the repo).

- `phrases.json`: 41 meal phrases (16 Urdu, 3 from QK's own reference phrase, 14 mixed Urdu/English, 8 English with Gulf dishes), with Roman, Hindi-letter and Urdu-letter versions where spoken in Urdu, and the app dish ids that count as correct. All ids checked against `js/nutrition.js`.
- `apple-stt.swift` + `Info.plist`: Apple Speech framework on the Mac (approximates the iPhone). It must run as an app bundle, or macOS kills it for the missing speech-permission text:

```
S=<scratch dir>; swiftc -O tools/eval-stt/apple-stt.swift -o $S/apple-stt -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker tools/eval-stt/Info.plist
mkdir -p $S/ShredAppleSTT.app/Contents/MacOS && cp $S/apple-stt $S/ShredAppleSTT.app/Contents/MacOS/ShredAppleSTT && cp tools/eval-stt/Info.plist $S/ShredAppleSTT.app/Contents/
/usr/libexec/PlistBuddy -c "Add :CFBundleExecutable string ShredAppleSTT" $S/ShredAppleSTT.app/Contents/Info.plist && codesign -s - --force $S/ShredAppleSTT.app
open -W -o $S/out.txt $S/ShredAppleSTT.app --args hi-IN clip1.wav clip2.wav
```

Synthetic clips: `say -v Lekha` (hi_IN) reads the `deva` text; `say -v Rishi|Aman|Tara` (en_IN) and `Daniel` (en_GB) read `roman`. Convert with `afconvert -f WAVE -d LEI16@16000`. Synthetic audio flatters every engine; QK's own recordings in `~/shred-eval-data/voice-qk/` should be the main set.
