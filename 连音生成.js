function getClientInfo() {
  return {
    "name" : "Tuplet Generator",
    "category" : "小工具",
    "author" : "QWQ_summer",
    "versionNumber" : 6,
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

// ===== 提示框 =====
// 面板（SidePanelSection）环境没有同步版 SV.showMessageBox，只能用异步版
function showMessage(message) {
  if (SV.showMessageBoxAsync) {
    SV.showMessageBoxAsync("连音生成器", message);
  } else if (SV.showMessageBox) {
    SV.showMessageBox("连音生成器", message);
  }
}

/**
 * 获取候选轨道：优先钢琴卷帘当前打开的轨道（用户正在编辑的那条），
 * 退回工程第 1 条轨道；工程无任何轨道返回 null。
 */
function getCandidateTrack() {
  var project = SV.getProject();
  try {
    var cur = SV.getMainEditor().getCurrentTrack();
    if (cur) return cur;
  } catch (e) { /* 忽略，继续退回 */ }
  try {
    if (project.getNumTracks() > 0) return project.getTrack(0);
  } catch (e2) { /* 忽略 */ }
  return null;
}

/**
 * 读取组块的内容右端（绝对 blicks）。空组等边界情形下 getEnd()
 * 可能无有效返回值，读不到时退化为 fallbackL，避免计算产生 NaN。
 */
function readContentEndAbs(ref, fallbackL) {
  try {
    var e = ref.getEnd();
    if (typeof e === "number" && isFinite(e) && e >= fallbackL - 2) return e;
  } catch (err) { /* 忽略 */ }
  return fallbackL;
}

/**
 * 读取空白（无音符）音符组的组块边界（绝对 blicks）。
 * 关键：getOnset()/getEnd() 是“首/末音符 + timeOffset”的内容派生值，空组
 * 没有音符时 timeOffset 可能为 0 或未与组块实际位置同步，不可直接当左缘。
 * 左缘优先取 getOnset()（SV 对空组返回组块起点本身），无效/为 0 时退回
 * timeOffset；右缘取 getEnd()，读不到或小于左缘时退化为左缘（零宽）。
 * 返回值：{ "L": 组块左缘, "R": 组块右缘 }（均 >= 0，R >= L）。
 */
function readEmptyFrameAbs(ref) {
  var L = null;
  try {
    var o = ref.getOnset();
    if (typeof o === "number" && isFinite(o) && o > 0) L = o;
  } catch (e1) { /* 忽略 */ }
  if (L === null) {
    try {
      var t = ref.getTimeOffset();
      if (typeof t === "number" && isFinite(t) && t > 0) L = t;
    } catch (e2) { /* 忽略 */ }
  }
  if (L === null || !isFinite(L) || L < 0) L = 0;
  var R = L;
  try {
    var e = ref.getEnd();
    if (typeof e === "number" && isFinite(e) && e > L) R = e;
  } catch (e3) { /* 忽略 */ }
  return { "L": L, "R": R };
}

/**
 * 面板环境的【是/否/取消】三键询问。环境不支持异步选择框时自动按
 * 【是】处理（保证新音符可见，而不是静默失败）。
 * 用户取消时不回调；回调参数 true=是 / false=否。
 */
function askYesNoCancel(title, msg, callback) {
  if (SV.showYesNoCancelBoxAsync) {
    SV.showYesNoCancelBoxAsync(title, msg, function(answer) {
      if (answer === "cancel") return;
      callback(answer === "yes");
    });
  } else {
    callback(true); // 无异步选择框的兜底：默认“是”
  }
}

/**
 * 解析本次生成的目标音符组引用（只读，不创建）。
 * 关键点：每条 Track 的第一个 NoteGroupReference 永远是 main group，
 * 而 main group 禁止 addNote（会报 "notes cannot be added to a track's
 * main group"），因此解析时必须用 isMain() 排除它。
 * 优先级：主界面选中的组（非 main）→ 钢琴帘当前打开的组 → Track0 上
 * 播放头左侧最近的非 main 组 → Track0 上第一个非 main 组。
 * 返回 NoteGroupReference；若轨道上不存在任何用户音符组则返回 null。
 */
function resolveTargetGroupRef(playheadBlicks) {
  var project = SV.getProject();
  var editor = SV.getMainEditor();
  var selection = editor.getSelection();

  // 1. 用户在主界面手动选中的音符组块（取第一个非 main 组）
  if (selection.hasSelectedGroups()) {
    var selectedGroups = selection.getSelectedGroups();
    for (var i = 0; i < selectedGroups.length; i++) {
      var g = selectedGroups[i];
      if (g && !g.isMain() && !g.isInstrumental()) return g;
    }
  }

  // 2. 钢琴卷帘窗中当前打开的组
  var currentScope = editor.getCurrentGroup();
  if (currentScope && !currentScope.isMain() && !currentScope.isInstrumental()) return currentScope;

  // 3. 播放头左侧最近的非 main 组；4. 否则取第一个非 main 组
  // 注：Track 的方法名是 getNumGroups()（返回数含 main group），
  // 并不存在 getNumGroupReferences()（v4 曾误用导致 TypeError）。
  var track = getCandidateTrack();
  if (!track) return null;
  try {
    var numRefs = track.getNumGroups();
    var bestRef = null;
    var bestOffset = -999999999;
    var firstNonMain = null;
    for (var j = 0; j < numRefs; j++) {
      var ref = track.getGroupReference(j);
      if (!ref || ref.isMain() || ref.isInstrumental()) continue; // 跳过 main / 音频组
      if (!firstNonMain) firstNonMain = ref;
      var off = ref.getTimeOffset();
      if (off <= playheadBlicks && off > bestOffset) {
        bestRef = ref;
        bestOffset = off;
      }
    }
    if (bestRef) return bestRef;
    return firstNonMain; // 可能为 null（轨道上没有任何用户音符组）
  } catch (e) {
    return null;
  }
}

/**
 * 在播放头位置自动创建一个音符组（NoteGroup + 挂在当前轨道上的引用）。
 * 成功返回引用，失败返回 null（自动创建不可用时由调用方提示用户手动创建）。
 */
function createGroupAtPlayhead(playheadBlicks) {
  try {
    var project = SV.getProject();
    var track = getCandidateTrack();
    if (!track) return null;
    var newGroup = SV.create("NoteGroup");
    project.addNoteGroup(newGroup);
    var newRef = SV.create("NoteGroupReference");
    newRef.setTarget(newGroup);
    newRef.setTimeOffset(playheadBlicks);
    track.addGroupReference(newRef);
    return newRef;
  } catch (e) {
    return null;
  }
}

/**
 * 把音符组右边界延长到能容纳“组内坐标 lastEndBlicks”处。
 * 起点不变、只向右延长（等效于用户手动拖长组块右缘），
 * 用于让超出旧边界的音符显示并开始渲染。
 */
function extendGroupToCover(ref, lastEndBlicks) {
  var curDur = ref.getDuration();
  var needDur = ref.getTimeOffset() + lastEndBlicks - ref.getOnset();
  if (needDur > curDur) {
    ref.setTimeRange(ref.getOnset(), needDur);
  }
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

/**
 * 把连音网格写入目标音符组（所有时值均为组内坐标 blicks）。
 * 写入成功返回组内最右端（最后一个音符的结束位置），供组块延长判断使用。
 */
function writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks) {
  var editor = SV.getMainEditor();
  var selection = editor.getSelection();
  selection.clearAll();

  var totalNotes = pitches.length;
  var lastEndBlicks = startBlicks;
  for (var g = 0; g < numGroups; g++) {
    var groupStart = Math.round(startBlicks + g * totalBlicks);
    for (var s = 0; s < count; s++) {
      var idx = g * count + s;
      if (idx >= totalNotes) break; // 末组不足连音数的位置留空（休止）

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
      if (onset + dur > lastEndBlicks) lastEndBlicks = onset + dur;
    }
  }
  return lastEndBlicks;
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

  var project = SV.getProject();
  var editor = SV.getMainEditor();
  var timeAxis = project.getTimeAxis();
  var playheadSec = SV.getPlayback().getPlayhead();
  var playheadBlicks = timeAxis.getBlickFromSeconds(playheadSec);

  var baseQuarters = getBaseQuarterValue();
  var totalQuarters = baseQuarters * multiplier;
  var totalBlicks = totalQuarters * SV.QUARTER;
  var noteDuration = Math.floor(totalBlicks / count);

  var scaleKey = getCurrentScaleKey();
  var direction = getDirection();
  var pitches = buildPitchList(scaleKey, direction, count);
  var totalNotes = pitches.length;
  var numGroups = Math.ceil(totalNotes / count);

  // ---- 情况一：轨道上没有可用音符组（main group 已排除）----
  // 先尝试自动在播放头处创建音符组并生成；自动创建失败才提示手动创建。
  var targetRef = resolveTargetGroupRef(playheadBlicks);
  if (!targetRef) {
    project.newUndoRecord();
    targetRef = createGroupAtPlayhead(playheadBlicks);
    if (!targetRef) {
      showMessage("当前轨道没有可用的音符组，且自动创建失败。请先在轨道上创建并进入一个音符组（或把播放头移到已有音符组上）后重试。");
      return;
    }
    editor.setCurrentGroup(targetRef);
    var newGroupObj = targetRef.getTarget();
    // 新组内容从组内 0 开始（块起点=播放头）。写完音符后显式设置
    // 组块长度，否则新音符会超出默认边界而不可见。
    var newLastEndBlicks = writeTupletsToGroup(newGroupObj, 0, count, pitches, numGroups, noteDuration, totalBlicks);
    targetRef.setTimeRange(playheadBlicks, newLastEndBlicks);
    return;
  }

  // ---- 情况二：有可用音符组 ----
  var group = targetRef.getTarget();
  if (!group) return;
  editor.setCurrentGroup(targetRef);

  var timeOffset = targetRef.getTimeOffset();
  // 生成区（绝对 blicks）：起点 = 播放头
  var genStartAbs = playheadBlicks;
  var genEndAbs = playheadBlicks + numGroups * totalBlicks;
  // 生成区（组内坐标，起点可能为负 = 播放头在组块左缘之前）
  var startBlicks = genStartAbs - timeOffset;
  var regionEndBlicks = genEndAbs - timeOffset;

  // 组内还没有任何音符：先判断新音符是否越出组块边界，越界时与非空组
  // 一样弹三键询问（不再静默调整）。批准后只扩展被越界的边、未越界的边
  // 保持原位，绝不整块搬动组块。
  if (group.getNumNotes() === 0) {
    var fr = readEmptyFrameAbs(targetRef);
    var vacantL = fr.L;
    var vacantR = fr.R;
    var needLeft = (genStartAbs < vacantL - 2);
    var needRight = (genEndAbs > vacantR + 2);

    if (needLeft || needRight) {
      var emptyMsg;
      if (needLeft && needRight) {
        emptyMsg = "播放头位于空白音符组之外，新生成的音符会同时超出音符组的左右边界而不可见、不渲染。\n\n"
          + "【是】自动扩展音符组边界，让新音符全部显示\n"
          + "【否】保持音符组不变，照常生成（超出部分需你手动调整音符组后才会显示）\n"
          + "【取消】不生成";
      } else if (needLeft) {
        emptyMsg = "播放头位于空白音符组前方，新生成的音符会超出音符组左边界而不可见、不渲染。\n\n"
          + "【是】只向左扩展音符组左边界到播放头，让新音符全部显示\n"
          + "【否】保持音符组不变，照常生成（超出部分需你手动调整音符组后才会显示）\n"
          + "【取消】不生成";
      } else {
        emptyMsg = "新生成的音符终点超出空白音符组的右边界，超出部分不可见、不渲染。\n\n"
          + "【是】只向右扩展音符组右边界，让新音符全部显示\n"
          + "【否】保持音符组不变，照常生成（超出部分需你手动调整音符组后才会显示）\n"
          + "【取消】不生成";
      }
      askYesNoCancel("连音生成器", emptyMsg, function(adjust) {
        project.newUndoRecord();
        if (adjust) {
          var newL = needLeft ? genStartAbs : vacantL;
          var newR = (needRight && genEndAbs > vacantR) ? genEndAbs : vacantR;
          if (newR <= newL) newR = genEndAbs + 1; // 保险：杜绝零宽/负宽
          targetRef.setTimeRange(newL, newR - newL);
        }
        writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks);
      });
      return;
    }

    // 新音符完全落在现有组块边界内：直接生成
    project.newUndoRecord();
    writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks);
    return;
  }

  // 非空组：内容左/右端（绝对 blicks）。音符落在该范围之外时不可见、不渲染。
  // 左缘取 getOnset()（内容起点）与 timeOffset 中较右者：若组内残留着越界
  // 音符会把 getOnset() 污染得偏小，此时用 timeOffset 兜底，避免漏判“播放头
  // 在组前方”而静默生成。
  var frameL = targetRef.getOnset();
  try {
    var toL = targetRef.getTimeOffset();
    if (typeof toL === "number" && isFinite(toL) && toL > frameL) frameL = toL;
  } catch (te) { /* 忽略 */ }
  var contentEndAbs = readContentEndAbs(targetRef, frameL);

  // 生成区起点超出组块左缘（播放头在组前方）：询问是否向左扩展边界
  var needExtendLeft = (genStartAbs < frameL - 2);
  // 生成区右端超出内容右端（播放头在组后方）：询问是否向右扩展边界
  var needExtendRight = (genEndAbs > contentEndAbs + 2);

  if (needExtendLeft) {
    askYesNoCancel(
      "连音生成器",
      "播放头位于音符组范围之外（前方），新生成的音符会超出音符组左边界而不可见、不渲染。\n\n"
        + "【是】自动向左扩展音符组边界，让新音符全部显示\n"
        + "【否】保持音符组不变，照常生成（超出部分需你手动调整音符组后才会显示）\n"
        + "【取消】不生成",
      function(adjust) {
        project.newUndoRecord();
        if (adjust) {
          // 只把组块左缘移到播放头（setTimeRange 不影响 timeOffset，
          // 已有音符位置不变）；右缘取内容右端与生成区右端的较远者。
          var frameR = (contentEndAbs > genEndAbs) ? contentEndAbs : genEndAbs;
          targetRef.setTimeRange(genStartAbs, frameR - genStartAbs);
        }
        writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks);
      }
    );
    return;
  }

  if (needExtendRight) {
    askYesNoCancel(
      "连音生成器",
      "播放头位于音符组范围之外（后方），新生成的音符会超出音符组右边界而不可见、不渲染。\n\n"
        + "【是】自动向右扩展音符组边界，让新音符全部显示\n"
        + "【否】保持音符组不变，照常生成（超出部分需你手动拉长音符组后才会显示）\n"
        + "【取消】不生成",
      function(adjust) {
        project.newUndoRecord();
        if (adjust) {
          extendGroupToCover(targetRef, regionEndBlicks);
        }
        writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks);
      }
    );
    return;
  }

  // 正常路径：生成区域完全在组块范围内，直接生成
  project.newUndoRecord();
  var lastEndBlicks = writeTupletsToGroup(group, startBlicks, count, pitches, numGroups, noteDuration, totalBlicks);
  // 保险：万一计算误差导致略超边界，自动微调组块右缘
  extendGroupToCover(targetRef, lastEndBlicks);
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
