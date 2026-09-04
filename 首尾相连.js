function getClientInfo() {
  return {
    "name" : "首尾相连 - 连奏（填平选中音符间隙）",
    "category" : "音符编辑",
    "author" : "QWQ_summer",
    "versionNumber" : 1,
    "minEditorVersion" : 65536
  };
}

function main() {
  var selection = SV.getMainEditor().getSelection();
  var selectedNotes = selection.getSelectedNotes();

  if (selectedNotes.length < 2) {
    SV.showMessageBox("首尾相连", "请至少选择两个或以上的音符进行操作。");
    SV.finish();
    return;
  }

  // 1. 按开始时间（Onset）升序排序
  selectedNotes.sort(function(a, b) {
    return a.getOnset() - b.getOnset();
  });

  // 2. 开始时间相同（误差 < 2 blicks）的音符视为同一网格线，归为一组（整体）
  var groups = [];
  var currentGroup = [selectedNotes[0]];
  for (var i = 1; i < selectedNotes.length; i++) {
    if (Math.abs(selectedNotes[i].getOnset() - selectedNotes[i - 1].getOnset()) < 2) {
      currentGroup.push(selectedNotes[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [selectedNotes[i]];
    }
  }
  groups.push(currentGroup);

  // 3. 仅当本组尾部短于下一组头部（存在间隙）时，延长到下一组头部；
  //    已重叠（尾部 >= 下一组头部）的保持不动，交给"删除重叠"处理（两者互补）
  for (var g = 0; g < groups.length - 1; g++) {
    var thisGroup = groups[g];
    var nextHead = groups[g + 1][0].getOnset();

    for (var n = 0; n < thisGroup.length; n++) {
      var note = thisGroup[n];
      if (note.getEnd() < nextHead) {
        var newDuration = nextHead - note.getOnset();
        if (newDuration > 0) {
          note.setDuration(newDuration);
        }
      }
    }
  }

  SV.showMessageBox("执行成功", "已成功填平所选音符的间隙。");
  SV.finish();
}
