function getClientInfo() {
  return {
    "name" : "Cubase 风格 - 一键缩短重叠音符尾部",
    "category" : "音符编辑",
    "author" : "AI Assistant",
    "versionNumber" : 1,
    "minEditorVersion" : 65536
  };
}

function main() {
  var selection = SV.getMainEditor().getSelection();
  var selectedNotes = selection.getSelectedNotes();
  
  if (selectedNotes.length < 2) {
    SV.showMessageBox("提示", "请至少选择两个或以上的音符进行操作。");
    SV.finish();
    return;
  }

  // 1. 按音符的开始时间（Onset）升序排序
  selectedNotes.sort(function(a, b) {
    return a.getOnset() - b.getOnset();
  });

  // 2. 将音符按相同的网格开始时间进行“分组”
  var groups = [];
  var currentGroup = [selectedNotes[0]];

  for (var i = 1; i < selectedNotes.length; i++) {
    var prevNote = selectedNotes[i - 1];
    var currNote = selectedNotes[i];
    
    // 如果开始时间完全相同（允许极小误差，这里用1bilit误差以内视为对齐）
    if (Math.abs(currNote.getOnset() - prevNote.getOnset()) < 2) {
      currentGroup.push(currNote);
    } else {
      groups.push(currentGroup);
      currentGroup = [currNote];
    }
  }
  groups.push(currentGroup); // 压入最后一组

  // 3. 遍历分组，根据“下一个分组的头部”缩短当前分组内重叠的尾部
  for (var g = 0; g < groups.length - 1; g++) {
    var thisGroup = groups[g];
    var nextGroup = groups[g + 1];
    
    // 下一个部分的音符头位置
    var nextNoteHead = nextGroup[0].getOnset();

    // 检查当前组内的所有音符
    for (var n = 0; n < thisGroup.length; n++) {
      var note = thisGroup[n];
      var noteEnd = note.getEnd(); // 获取当前音符尾部位置

      // 如果尾部已经超过了下一个音符的头部（产生了横向重叠）
      if (noteEnd > nextNoteHead) {
        var currentOnset = note.getOnset();
        // 计算新的长度 = 下一个音符头 - 当前音符头
        var newDuration = nextNoteHead - currentOnset;
        
        if (newDuration > 0) {
          note.setDuration(newDuration); // 精准缩短到下一音符头
        }
      }
    }
  }

  SV.showMessageBox("执行成功", "已成功优化所选重叠音符的尾部。");
  SV.finish();
}
