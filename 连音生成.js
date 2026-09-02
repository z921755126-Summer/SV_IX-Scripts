function getClientInfo() {
  return {
    "name" : "Tuplet Generator",
    "category" : "小工具",
    "author" : "QWQ_summer",
    "versionNumber" : 3,
    "minEditorVersion" : 131330,
    "type" : "SidePanelSection"
  };
}

// 定义控件变量
var baseNoteCombo = SV.create("WidgetValue");
var scaleCombo = SV.create("WidgetValue");
var directionCombo = SV.create("WidgetValue");
var tuplet2Button = SV.create("WidgetValue");
var tuplet3Button = SV.create("WidgetValue");
var tuplet5Button = SV.create("WidgetValue");
var tuplet7Button = SV.create("WidgetValue");
var tuplet9Button = SV.create("WidgetValue");
var tuplet10Button = SV.create("WidgetValue");

baseNoteCombo.setValue(1);
scaleCombo.setValue(1);     // 默认自然大调
directionCombo.setValue(0); // 默认上行
directionCombo.setEnabled(true);

// 音阶定义：全部以 C 为主音，intervals 为相对 C 的半音数（升序）。
// "unison" 为“同音与替换”模式（非音阶）：
//   - 钢琴帘中有选中音符时：按目标时值/连音原地替换选中音符（保持音高与顺序）；
//   - 无选中音符时：在播放头位置生成同音（C4）连音（原有功能）。
var SCALES = {
  "unison":       { "name": "Unison & Replace", "intervals": null },
  "major":        { "name": "Natural Major",    "intervals": [0, 2, 4, 5, 7, 9, 11] },
  "naturalMinor": { "name": "Natural Minor",    "intervals": [0, 2, 3, 5, 7, 8, 10] },
  "melodicMinor": { "name": "Melodic Minor",    "intervals": [0, 2, 3, 5, 7, 9, 11], "descendingIntervals": [0, 2, 3, 5, 7, 8, 10] },
  "pentGong":     { "name": "Pentatonic Gong",  "intervals": [0, 2, 4, 7, 9] },
  "pentShang":    { "name": "Pentatonic Shang", "intervals": [0, 2, 5, 7, 10] },
  "pentJue":      { "name": "Pentatonic Jue",   "intervals": [0, 3, 5, 8, 10] },
  "pentZhi":      { "name": "Pentatonic Zhi",   "intervals": [0, 2, 5, 7, 9] },
  "pentYu":       { "name": "Pentatonic Yu",    "intervals": [0, 3, 5, 7, 10] },
  "dorian":       { "name": "Dorian",           "intervals": [0, 2, 3, 5, 7, 9, 10] },
  "phrygian":     { "name": "Phrygian",         "intervals": [0, 1, 3, 5, 7, 8, 10] },
  "lydian":       { "name": "Lydian",           "intervals": [0, 2, 4, 6, 7, 9, 11] },
  "mixolydian":   { "name": "Mixolydian",       "intervals": [0, 2, 4, 5, 7, 9, 10] },
  "locrian":      { "name": "Locrian",          "intervals": [0, 1, 3, 5, 6, 8, 10] }
};

// 音阶下拉框的显示顺序
var SCALE_ORDER = [
  "unison", "major", "naturalMinor", "melodicMinor",
  "pentGong", "pentShang", "pentJue", "pentZhi", "pentYu",
  "dorian", "phrygian", "lydian", "mixolydian", "locrian"
];

function getBaseQuarterValue() {
  var idx = baseNoteCombo.getValue();
  if (idx === 0) return 2.0;
  if (idx === 1) return 1.0;
  if (idx === 2) return 0.5;
  if (idx === 3) return 0.25;
  if (idx === 4) return 0.125;
  return 1.0;
}

function getCurrentScaleKey() {
  return SCALE_ORDER[scaleCombo.getValue()];
}

function getDirection() {
  return directionCombo.getValue(); // 0 = 上行，1 = 下行
}

/**
 * 生成待插入音符的音高序列（MIDI 编号）。
 * - 同音与替换：全部为 C4(60)，共 count 个（无选中音符时的后备行为）。
 * - 音阶上行：从主音 C4 开始按音阶依次升高，连音数多于音阶音符数时跨八度向上扩展。
 * - 音阶下行：从主音 C5 开始沿音阶依次降低（与上行对称，音符数同为音阶音符数），
 *   连音数多于音阶音符数时跨八度向下扩展。
 * 返回的数组长度 = max(count, 音阶音符数)；末组不足连音数的位置由调用方留空（休止）。
 */
function buildPitchList(scaleKey, direction, count) {
  if (scaleKey === "unison") {
    var unisonPitches = [];
    for (var i = 0; i < count; i++) {
      unisonPitches.push(60);
    }
    return unisonPitches;
  }

  var scale = SCALES[scaleKey];
  var intervals = (direction === 1 && scale.descendingIntervals)
    ? scale.descendingIntervals
    : scale.intervals;
  var len = intervals.length;
  var totalNotes = Math.max(count, len);

  var pitches = [];
  for (var n = 0; n < totalNotes; n++) {
    if (direction === 1) {
      // 下行：从主音 C5 开始，沿音阶向下
      if (n === 0) {
        pitches.push(72);
      } else {
        var m = n - 1;
        var octave = Math.floor(m / len);
        var j = m % len;
        pitches.push(72 - 12 * (octave + 1) + intervals[len - 1 - j]);
      }
    } else {
      // 上行：从主音 C4 开始
      pitches.push(60 + intervals[n % len] + 12 * Math.floor(n / len));
    }
  }
  return pitches;
}

/**
 * 绝对安全的音符组获取逻辑（不调用任何非法 Track API）
 */
function getActiveGroupReferenceAtPlayhead() {
  var project = SV.getProject();
  var editor = SV.getMainEditor();
  var selection = editor.getSelection();

  var playheadSec = SV.getPlayback().getPlayhead();
  var playheadBlicks = project.getTimeAxis().getBlickFromSeconds(playheadSec);

  // 1. 如果用户在主界面手动选中了某个音符组块，直接使用选中的第一个组
  if (selection.hasSelectedGroups()) {
    var selectedGroups = selection.getSelectedGroups();
    if (selectedGroups.length > 0) {
      return selectedGroups[0];
    }
  }

  // 2. 如果用户已经双击进入了钢琴卷帘窗的某个组内，直接使用当前组
  var currentScope = editor.getCurrentGroup();
  if (currentScope) {
    return currentScope;
  }

  // 3. 兜底方案：既然 API 不允许获取选中轨道，我们强制使用工程的第 1 条轨道 (Track 0)
  if (project.getNumTracks() === 0) {
    return null; // 工程里连轨道都没有则放弃
  }
  var track = project.getTrack(0);

  // 4. 检查这条轨道上是否有音符组
  var numRefs = track.getNumGroupReferences();
  if (numRefs > 0) {
    var bestRef = track.getGroupReference(0);
    var bestOffset = -999999999;

    // 寻找在播放头左侧且距离最近的音符组
    for (var i = 0; i < numRefs; i++) {
      var ref = track.getGroupReference(i);
      if (!ref) continue;

      var offset = ref.getTimeOffset();
      if (offset <= playheadBlicks && offset > bestOffset) {
        bestRef = ref;
        bestOffset = offset;
      }
    }
    return bestRef;
  }

  // 5. 核心需求：如果整条轨道一个音符组都没有，在播放头位置新建一个！
  var newGroup = SV.create("NoteGroup");
  project.addNoteGroup(newGroup);

  var newRef = SV.create("NoteGroupReference");
  newRef.setTarget(newGroup);
  newRef.setTimeOffset(playheadBlicks);

  track.addGroupReference(newRef);

  return newRef;
}

/**
 * “同音与替换”模式：把选中的音符在不改变音高和顺序的前提下，
 * 调整为目标时值和连音。
 * - 选中音符（按 onset 排序）中 onset 相同的视为一个“单元”（同一网格线上的整体/和弦）。
 * - 单元数少于连音数：反复单元填满连音（如 C4 D4 E4 + 7连音 -> C4 D4 E4 C4 D4 E4 C4）。
 * - 单元数多于连音数：反复连音排完所有单元，末组不足留空
 *   （如 C4 D4 E4 + 2连音 -> (C4 D4)(E4 空)）。
 * - 替换从最早一个选中音符的位置开始；替换后的音符会保持原歌词等属性并处于选中状态。
 */
function replaceSelectedWithTuplets(selectedNotes, count, multiplier) {
  var editor = SV.getMainEditor();
  var targetRef = editor.getCurrentGroup();
  if (!targetRef) return;
  var group = targetRef.getTarget();
  if (!group) return;

  // 1. 先克隆选中音符（此时原音符仍挂在组内，克隆安全），并记录 onset
  var entries = [];
  for (var i = 0; i < selectedNotes.length; i++) {
    entries.push({
      "clone": selectedNotes[i].clone(),
      "onset": selectedNotes[i].getOnset(),
      "order": i
    });
  }

  // 2. 按 onset 稳定排序（onset 相同时保持选中时的相对顺序）
  entries.sort(function(a, b) {
    if (a.onset !== b.onset) return a.onset - b.onset;
    return a.order - b.order;
  });

  // 3. onset 相同的克隆音符合并为一个“单元”（同一网格线 = 一个整体）
  var units = [];
  for (var i = 0; i < entries.length; i++) {
    if (i === 0 || entries[i].onset !== entries[i - 1].onset) {
      units.push([]);
    }
    units[units.length - 1].push(entries[i].clone);
  }

  var firstOnset = entries[0].onset;

  var baseQuarters = getBaseQuarterValue();
  var totalQuarters = baseQuarters * multiplier;
  var totalBlicks = totalQuarters * SV.QUARTER;
  var noteDuration = Math.floor(totalBlicks / count);

  var numUnits = units.length;
  var totalSlots = Math.max(count, numUnits);
  var numGroups = Math.ceil(totalSlots / count);

  SV.getProject().newUndoRecord();

  // 4. 移除原有音符（按索引降序移除，避免索引偏移）
  var removeIndices = [];
  for (var i = 0; i < selectedNotes.length; i++) {
    removeIndices.push(selectedNotes[i].getIndexInParent());
  }
  removeIndices.sort(function(a, b) { return b - a; });
  for (var r = 0; r < removeIndices.length; r++) {
    group.removeNote(removeIndices[r]);
  }

  // 5. 按连音网格重新写入音符（同一单元被反复使用时再次克隆）
  var selection = editor.getSelection();
  selection.clearAll();

  for (var g = 0; g < numGroups; g++) {
    var groupStart = Math.round(firstOnset + g * totalBlicks);
    for (var s = 0; s < count; s++) {
      var slot = g * count + s;
      if (slot >= totalSlots) break; // 末组不足连音数的位置留空（休止）

      var unit = units[slot % numUnits];
      var onset = Math.round(groupStart + s * noteDuration);
      var dur = (s === count - 1)
        ? Math.round(groupStart + totalBlicks - onset)
        : Math.round(noteDuration);

      for (var u = 0; u < unit.length; u++) {
        var newNote = unit[u].clone();
        newNote.setTimeRange(onset, dur);
        group.addNote(newNote);
        selection.selectNote(newNote);
      }
    }
  }
}

function createTuplets(count, multiplier) {
  if (multiplier === undefined) {
    multiplier = 1.0;
  }

  // “同音与替换”模式：钢琴帘中有选中音符时进入原地替换
  if (getCurrentScaleKey() === "unison") {
    var selectedNotes = SV.getMainEditor().getSelection().getSelectedNotes();
    if (selectedNotes.length > 0) {
      replaceSelectedWithTuplets(selectedNotes, count, multiplier);
      return;
    }
    // 无选中音符时退回原有行为：在播放头位置生成同音连音
  }

  SV.getProject().newUndoRecord();

  var targetRef = getActiveGroupReferenceAtPlayhead();
  if (!targetRef) return;

  var group = targetRef.getTarget();
  if (!group) return;

  var editor = SV.getMainEditor();
  editor.setCurrentGroup(targetRef);

  var selection = editor.getSelection();
  var playheadSec = SV.getPlayback().getPlayhead();
  var timeAxis = SV.getProject().getTimeAxis();

  var playheadBlicks = timeAxis.getBlickFromSeconds(playheadSec);
  var startBlicks = playheadBlicks - targetRef.getTimeOffset();

  var baseQuarters = getBaseQuarterValue();
  var totalQuarters = baseQuarters * multiplier;
  var totalBlicks = totalQuarters * SV.QUARTER;
  var noteDuration = Math.floor(totalBlicks / count);

  selection.clearAll();

  var scaleKey = getCurrentScaleKey();
  var direction = getDirection();
  var pitches = buildPitchList(scaleKey, direction, count);
  var totalNotes = pitches.length;
  var numGroups = Math.ceil(totalNotes / count);

  // 按组依次插入连音；不足连音数的末组位置留空（休止）
  for (var g = 0; g < numGroups; g++) {
    var groupStart = Math.round(startBlicks + g * totalBlicks);
    for (var s = 0; s < count; s++) {
      var idx = g * count + s;
      if (idx >= totalNotes) break;

      var onset = Math.round(groupStart + s * noteDuration);
      var dur = (s === count - 1)
        ? Math.round(groupStart + totalBlicks - onset)
        : Math.round(noteDuration);

      var note = SV.create("Note");
      note.setTimeRange(onset, dur);
      note.setPitch(pitches[idx]);
      note.setLyrics("la");

      group.addNote(note);
      selection.selectNote(note);
    }
  }
}

tuplet2Button.setValueChangeCallback(function() { createTuplets(2, 1.5); });
tuplet3Button.setValueChangeCallback(function() { createTuplets(3, 1.0); });
tuplet5Button.setValueChangeCallback(function() { createTuplets(5, 1.0); });
tuplet7Button.setValueChangeCallback(function() { createTuplets(7, 1.0); });
tuplet9Button.setValueChangeCallback(function() { createTuplets(9, 1.0); });
tuplet10Button.setValueChangeCallback(function() { createTuplets(10, 1.0); });

// 选择“同音与替换”时无需方向，禁用方向选择
scaleCombo.setValueChangeCallback(function() {
  directionCombo.setEnabled(getCurrentScaleKey() !== "unison");
});

var baseNoteChoices = ["1/2 Note", "1/4 Note", "1/8 Note", "1/16 Note", "1/32 Note"];
var scaleChoices = SCALE_ORDER.map(function(k) { return SCALES[k].name; });
var directionChoices = ["Ascending", "Descending"];

function getSidePanelSectionState() {
  return {
    "title": SV.T("Tuplet Generator"),
    "rows": [
      {
        "type": "Label",
        "text": SV.T("Select Base Note Value:")
      },
      {
        "type": "Container",
        "columns": [
          {
            "type": "ComboBox",
            "choices": baseNoteChoices.map(function(c) { return SV.T(c); }),
            "width": 1.0,
            "value": baseNoteCombo,
            "readOnly": true
          }
        ]
      },
      {
        "type": "Label",
        "text": SV.T("Select Scale:")
      },
      {
        "type": "Container",
        "columns": [
          {
            "type": "ComboBox",
            "choices": scaleChoices.map(function(c) { return SV.T(c); }),
            "width": 1.0,
            "value": scaleCombo,
            "readOnly": true
          }
        ]
      },
      {
        "type": "Label",
        "text": SV.T("Direction:")
      },
      {
        "type": "Container",
        "columns": [
          {
            "type": "ComboBox",
            "choices": directionChoices.map(function(c) { return SV.T(c); }),
            "width": 1.0,
            "value": directionCombo,
            "readOnly": true
          }
        ]
      },
      {
        "type": "Container",
        "columns": [
          { "type": "Button", "text": SV.T("Tuplet 2"), "width": 0.5, "value": tuplet2Button },
          { "type": "Button", "text": SV.T("Tuplet 3"), "width": 0.5, "value": tuplet3Button }
        ]
      },
      {
        "type": "Container",
        "columns": [
          { "type": "Button", "text": SV.T("Tuplet 5"), "width": 0.5, "value": tuplet5Button },
          { "type": "Button", "text": SV.T("Tuplet 7"), "width": 0.5, "value": tuplet7Button }
        ]
      },
      {
        "type": "Container",
        "columns": [
          { "type": "Button", "text": SV.T("Tuplet 9"), "width": 0.5, "value": tuplet9Button },
          { "type": "Button", "text": SV.T("Tuplet 10"), "width": 0.5, "value": tuplet10Button }
        ]
      }
    ]
  };
}

function getTranslations(langCode) {
  if (langCode == "zh-cn") {
    return [
      ["Tuplet Generator", "连音生成器"],
      ["Select Base Note Value:", "选择基准音符时值："],
      ["1/2 Note", "1/2 音符 (二分)"],
      ["1/4 Note", "1/4 音符 (四分)"],
      ["1/8 Note", "1/8 音符 (八分)"],
      ["1/16 Note", "1/16 音符 (十六分)"],
      ["1/32 Note", "1/32 音符 (三十二分)"],
      ["Select Scale:", "选择音阶："],
      ["Unison & Replace", "同音与替换"],
      ["Natural Major", "自然大调"],
      ["Natural Minor", "自然小调"],
      ["Melodic Minor", "旋律小调"],
      ["Pentatonic Gong", "五声宫调式"],
      ["Pentatonic Shang", "五声商调式"],
      ["Pentatonic Jue", "五声角调式"],
      ["Pentatonic Zhi", "五声徵调式"],
      ["Pentatonic Yu", "五声羽调式"],
      ["Dorian", "多利亚调式"],
      ["Phrygian", "弗里几亚调式"],
      ["Lydian", "利底亚调式"],
      ["Mixolydian", "混合利底亚调式"],
      ["Locrian", "洛克里亚调式"],
      ["Direction:", "方向："],
      ["Ascending", "上行"],
      ["Descending", "下行"],
      ["Tuplet 2", "二连音"],
      ["Tuplet 3", "三连音"],
      ["Tuplet 5", "五连音"],
      ["Tuplet 7", "七连音"],
      ["Tuplet 9", "九连音"],
      ["Tuplet 10", "十连音"]
    ];
  }
  return [];
}
