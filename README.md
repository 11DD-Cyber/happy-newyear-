# 一二布布跨年默契卷

## 运行

电脑需要 Node.js 20 或更新版本。在项目目录执行：

```powershell
npm start
```

电脑上可用 http://localhost:8787 打开。两部手机如果在同一 Wi-Fi，可用电脑的局域网 IP 加端口 8787。异地玩时，把电脑上的 8787 端口接到 HTTPS 公网地址，两个人都打开同一个公网地址。游戏期间让电脑和后端保持运行。

- Android 可以安装调试版 APK。第一次打开时，粘贴游戏地址或房主的邀请链接。换了地址时点「更换游戏地址」。
- iPhone 用 Safari 打开 HTTPS 地址，从分享菜单选择「添加到主屏幕」。

## 双人玩法

一个人创建房间，另一个人输入六位房间码，或打开邀请链接。房间建立时从 42 道题里不放回地抽出 20 道。双方按相同顺序答题，只用一二和布布的头像选答案。两边都选完才揭晓，两边都点「下一题」后一起继续。结算后房主可以重新随机抽题。

房间保存在运行中的后端内存里。重启后端或超过 12 小时无人访问房间，旧房间会失效。

## 跨年倒计时

房间按房主创建时所在的时区计算下一次 1 月 1 日零点。等待加入、答题和结算时都能看到同一个倒计时。到点会出现烟花和新年祝福，关闭后可以继续当前那一题。

## 像素广场预览

首页可以进入像素广场。用方向键、WASD 或屏幕方向按钮移动，点「切换」轮流控制两只熊。角色把原表情的站立、步行和转身画面整理成像素动画帧。走到默契摊可以回到现有的双人游戏。广场是单机预览，投喂摊和娃娃机目前可查看摊位说明。

## 构建 APK

在装有 Android SDK 36 和兼容 Gradle 的 JDK 的电脑上，进入 `android` 目录运行 `./gradlew assembleDebug`（Windows 使用 `gradlew.bat assembleDebug`）。APK 在 `android/app/build/outputs/apk/debug/app-debug.apk`。

## 头像素材

- [一二头像，堆糖](https://m-2.duitang.com/blog?id=1244316835)
- [布布头像，堆糖](https://m-2.duitang.com/blog?id=1244316834)
- [节庆动图，搜狐「一二布布过大年表情包」](https://www.sohu.com/a/853617655_100192528)
- [「一把抱住」表情，MemeCub](https://memecub.com/zh/meme/tyoya73zreno)
- [「第 18 弹」反应动图，微博 ye姝](https://www.sina.cn/news/detail/5319499521985308.html)
- 广场角色帧从 [一二步行](https://tenor.com/de/view/bubu-walk-gif-3047642694707511759)、[一二背向](https://tenor.com/view/bubu-walking-gif-11766525696918048138)、[布布正面](https://tenor.com/view/dudu-dudu-bubu-strong-walk-gif-13002480066366649942) 和 [布布转身](https://tenor.com/view/bubu-dudu-bubu-dudu-duddu-dudu-fudu-gif-12949405512080526914) 的 GIF 提取。
