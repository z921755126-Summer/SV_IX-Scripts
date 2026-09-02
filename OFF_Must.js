function getClientInfo() {
return {
"name" : "OFF Mute (关闭全部静音)",
"category" : "全局轨道控制",
"author" : "QWQ_summer",
"versionNumber" : 1,
"minEditorVersion" : 65536
};
} 

function main() {
var project = SV.getProject();
if (!project) {
SV.finish();
return;
} 

var numTracks = project.getNumTracks(); 

// 遍历所有轨道，获取其绑定的混音器对象进行操作
for (var i = 0; i < numTracks; i++) {
var track = project.getTrack(i);
var mixer = track.getMixer(); // 获取核心混音器对象 

if (mixer && mixer.isMuted()) {
mixer.setMuted(false); // 关闭Mute
}
} 

SV.finish();
}
