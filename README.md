# weuor-tavern-toolbox

酒馆工具箱 0.1.2 实验版，适用于 SillyTavern 1.13.0 及以上。先停用四个独立插件，再将整个 weuor-tavern-toolbox 文件夹放到 data/<用户>/extensions/ 下，刷新页面。扩展设置中的「酒馆工具箱」可分别关闭模块，刷新生效。同一浏览器同一站点的账号共用开关。

默认启用优化助手、变量速改、按钮排版台和命定开局生成器。变量监控立即启动，首次打开时并行加载编辑界面及样式。检测到 TH-message-- 聊天 iframe 时优先加载命定开局，否则等浏览器空闲时加载（最长等待 1.5 秒）。自动增强独立启动，命定开局面板及样式在首次打开时加载。脚本调用请使用 await DestinyOpening.mountUI() 或 await DestinyOpening.open() 等待首次挂载。优化助手的设置页首次展开时才加载，字体、美化及聊天功能照常启动。测试时请检查初始角色卡、变量记录和按钮位置。回退时停用工具箱，重新启用独立插件。

SOURCES.txt 记录 github.com/2379452 下各源仓库的提交。子目录中的 upstream.json 保留原插件信息。
