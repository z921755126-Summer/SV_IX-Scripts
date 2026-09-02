function getClientInfo() {
	return {
		"name" : SV.T("Note - Select Notes After Playhead"),
		"category" : "AKD",
		"author" : "akd",
		"versionNumber" : 260811,
		"minEditorVersion" : 65540
	};
}

function main() {
	var sel = SV.getMainEditor().getSelection();
	var scope = SV.getMainEditor().getCurrentGroup();
	var group = scope.getTarget();
	var playhead = SV.getPlayback().getPlayhead();
	var timeAxis = SV.getProject().getTimeAxis();
	var playheadBlicks = timeAxis.getBlickFromSeconds(playhead) - scope.getTimeOffset();

	for (var i = 0; i < group.getNumNotes(); i++) {
		// 选中播放头位置及之后的所有音符（含播放头正处的音符）
		if (group.getNote(i).getEnd() > playheadBlicks) {
			sel.selectNote(group.getNote(i));
		}
	}
	SV.finish();
}

function getTranslations(langCode) {
	if (langCode == "ja-jp") { return [
			["Note - Select Notes After Playhead", "音符-再生ヘッド以降のすべての音符"],
		];
	} else if (langCode == "zh-cn") { return [
			["Note - Select Notes After Playhead", "音符-选中之后的所有音符"],
		];
	} else if (langCode == "zh-tw") { return [
			["Note - Select Notes After Playhead", "音符-選中之後的所有音符"],
		];
	}
	return [];
}
