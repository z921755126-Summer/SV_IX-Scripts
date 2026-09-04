function getClientInfo() {
  return {
    "name" : "Multi-Function Tools",
    "category" : "小工具",
    "author" : "QWQ_summer",
    "versionNumber" : 1,
    "minEditorVersion" : 131330,
    "type" : "SidePanelSection"
  };
}

// ===== 控件值 =====
var trimOverlapButton = SV.create("WidgetValue");
var offMuteButton = SV.create("WidgetValue");
var offSoloButton = SV.create("WidgetValue");

// ===== 功能一：删除重叠 —— 一键缩短重叠音符尾部 =====
function trimOverlappingNoteTails() {
  var selection = SV.getMainEditor().getSelection();
  var selectedNotes = selection.getSelectedNotes();

  if (selectedNotes.length < 2) {
    SV.showMessageBox("多功能工具", "删除重叠：请至少选择两个或以上的音符。");
    return;
  }

  // 1. 按开始时间（Onset）升序排序
  var sorted = selectedNotes.slice(0);
  sorted.sort(function(a, b) {
    return a.getOnset() - b.getOnset();
  });

  // 2. 开始时间相同（误差 < 2 blicks）的音符视为同一网格线，归为一组
  var groups = [];
  var currentGroup = [sorted[0]];
  for (var i = 1; i < sorted.length; i++) {
    if (Math.abs(sorted[i].getOnset() - sorted[i - 1].getOnset()) < 2) {
      currentGroup.push(sorted[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [sorted[i]];
    }
  }
  groups.push(currentGroup);

  // 3. 依据“下一个分组头部”的位置，缩短当前组内超出该位置的音符尾部
  var undoStarted = false;
  for (var g = 0; g < groups.length - 1; g++) {
    var nextHead = groups[g + 1][0].getOnset();
    for (var n = 0; n < groups[g].length; n++) {
      var note = groups[g][n];
      if (note.getEnd() > nextHead) {
        var newDuration = nextHead - note.getOnset();
        if (newDuration > 0) {
          if (!undoStarted) {
            SV.getProject().newUndoRecord(); // 实际修改前开启撤销记录
            undoStarted = true;
          }
          note.setDuration(newDuration);
        }
      }
    }
  }
}

// ===== 功能二：关闭所有轨道的静音（Mute） =====
function disableAllMutes() {
  var project = SV.getProject();
  if (!project) return;
  var numTracks = project.getNumTracks();
  for (var i = 0; i < numTracks; i++) {
    var track = project.getTrack(i);
    if (!track) continue;
    var mixer = track.getMixer();
    if (mixer && mixer.isMuted()) {
      mixer.setMuted(false);
    }
  }
}

// ===== 功能三：关闭所有轨道的独奏（Solo） =====
function disableAllSolos() {
  var project = SV.getProject();
  if (!project) return;
  var numTracks = project.getNumTracks();
  for (var i = 0; i < numTracks; i++) {
    var track = project.getTrack(i);
    if (!track) continue;
    var mixer = track.getMixer();
    if (mixer && mixer.isSolo()) {
      mixer.setSolo(false);
    }
  }
}

// ===== 回调绑定 =====
trimOverlapButton.setValueChangeCallback(function() { trimOverlappingNoteTails(); });
offMuteButton.setValueChangeCallback(function() { disableAllMutes(); });
offSoloButton.setValueChangeCallback(function() { disableAllSolos(); });

// ===== 面板 UI =====
function getSidePanelSectionState() {
  return {
    "title" : "多功能工具",
    "rows" : [
      {
        "type" : "Label",
        "text" : "音符编辑"
      },
      {
        "type" : "Container",
        "columns" : [
          {
            "type" : "Button",
            "text" : "删除重叠（缩短重叠音符尾部）",
            "width" : 1.0,
            "value" : trimOverlapButton
          }
        ]
      },
      {
        "type" : "Label",
        "text" : "轨道控制"
      },
      {
        "type" : "Container",
        "columns" : [
          {
            "type" : "Button",
            "text" : "关闭全部静音",
            "width" : 0.5,
            "value" : offMuteButton
          },
          {
            "type" : "Button",
            "text" : "关闭全部独奏",
            "width" : 0.5,
            "value" : offSoloButton
          }
        ]
      }
    ]
  };
}
