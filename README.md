# DJ山DJ男さん-RX-78-2

[ブラウザでプレイ](https://relay-rx2.0xkyosuke.workers.dev/) · 初回のAI分離時に約196MBをダウンロードします。音源の解析は端末内で行います。

ブラウザで動く2デッキのDJコントローラーです。スクラッチ、16個のパッド、ビート同期、エフェクト、録音、Auto Mix を使えます。

スマホでは画面下の DECK A、MIX、DECK B、LIBRARY で操作パネルを切り替えます。両デッキの再生ボタンとクロスフェーダーは常に画面下に表示されます。

通常モードでは台は動きません。AUTO MIX でデモ曲を再生し、ミキサーの **Dope Mode** をオンにすると、ベースやキックの低音が立ち上がるタイミングで紙吹雪が飛び、台が軽く沈んで戻ります。Dope Mode は映像演出専用です。オン・オフを切り替えても、両デッキの ⚡ MAX や個別のエフェクト、音量は変わりません。もう一度押すか Esc で自動演出を止められます。

- **FLOOR** でダンスフロアを画面いっぱいに表示します。再生中の曲はそのまま続きます。左下の **‹ DJ** または Esc で操作画面に戻ります。
- **Dope Mode** では、操作画面の四隅からレーザーが伸びます。テンポに合わせて動き、低音の立ち上がりで扇状に開きます。
- **SPECTRUM / SCOPE** でマスター出力の周波数表示と波形を切り替えます。
- **DROP** で Dope Mode のオン・オフにかかわらず手動で紙吹雪を飛ばせます。
- **MOTION** で振動、レーザー、紙吹雪を止められます。FLOOR は MOTION がオンのときに使えます。OS の「視差効果を減らす」が有効なら初期状態でオフです。

FX は音にかけるエフェクト（Effects）です。各デッキの CRUSH、DRIVE、GATE、LASER を重ねて使えます。⚡ MAX で4種のエフェクトと4拍目の高速リピートをまとめて有効にし、もう一度押すと元の組み合わせに戻ります。強さは DEPTH で調整してください。

[AIモデル込みのZIPをダウンロード](https://github.com/kyosuke25/relay-rx2/releases/download/v0.4.0/DJ-RX-78-2.zip)して展開し、PCのChromeで `index.html` を開きます。デモ曲が2曲入っているので、まずは AUTO MIX を押してみてください。

リポジトリのクローンや GitHub の「Download ZIP」にはAIモデルと推論ランタイムが含まれません。通常機能はそのまま使えます。起動後の「操作ガイド」にキー操作と各機能の説明があります。音源とキューはページを閉じると消えます。REC で録音を終了するとファイルを保存できます。

## STEMS

通常は簡易分離です。AI STEMS を押すと同梱の HTDemucs がこの端末で解析します。AI ✓ になったら、VOCAL、DRUMS、BASS、OTHER を個別に切り替えられます。推定結果には漏れや音質の変化があります。解析中の数字を押すと中止し、完了後に AI ✓ を押すと結果を削除します。AI 機能を使うときは ai フォルダーを index.html と同じ場所に置いてください。

解析は数GBのメモリを使い、実時間の数倍かかる場合があります。長い曲を多数読み込むとブラウザのメモリが不足することがあります。まず短い曲で試してください。デモはインスト曲のため VOCAL 成分はほとんどありません。

## プレイリスト

Spotify の自分のリストは Web API のアクセストークン、YouTube Music の公開リストは YouTube Data API v3 のキーを使用します。曲名と順番を取得し、手元の音源のファイル名と照合します。同名曲や表記揺れはプルダウンで修正してください。配信音声は取り込みません。ファイルからのアクセスが制限されているキーやブラウザでは取得に失敗することがあります。

## 今後の機能

- **音楽の自動生成（TBD）** — 未実装です。生成方式と実装時期は未定です。

## 技術スタック

Cloudflare Workers から静的ファイルを配信し、再生・ミックス・録音・AI音源分離はすべてブラウザ内で行います。手元の音源をサーバーにアップロードする必要はありません。

| 用途 | 技術 | このアプリでの役割 |
| --- | --- | --- |
| 画面・操作 | HTML、CSS、素の JavaScript、Pointer Events | マウスやタッチでジョグホイール、つまみ、パッドを操作 |
| 波形・演出 | Canvas 2D、AnalyserNode、requestAnimationFrame | 2曲の波形とビート位置を描画し、周波数ごとの音量に合わせて円盤を発光 |
| 音声処理 | Web Audio API、AudioWorklet | 44.1 kHz で再生し、スクラッチ、逆再生、EQ、エフェクト、クロスフェードを処理 |
| テンポ解析 | JavaScript、Float32Array | 音の立ち上がりの周期から BPM と拍の位置を推定し、SYNC と Auto Mix に利用 |
| 録音・試聴 | MediaRecorder、MediaStream、setSinkId | マスター出力を録音し、対応環境では試聴音を別のデバイスへ出力 |
| AI音源分離 | HTDemucs、demucs-web 1.0.2、ONNX Runtime Web 1.23.2 | Web Worker 内で WebAssembly を使って推論し、ボーカル・ドラム・ベース・その他の4パートに分離 |
| プレイリスト連携 | Fetch API、Spotify Web API、YouTube Data API v3 | 曲名と曲順を取得し、ローカル音源と照合 |
| ビルド | Python 3.10 以上、Node.js、npm、esbuild 0.28.2 | Python でデモ音源入りの HTML を生成し、esbuild で AI 処理用の JavaScript をまとめる |
| 配信 | Cloudflare Workers Static Assets | HTML と AI ランタイム、分割したモデルを配信。AI 関連ファイルは初めて AI STEMS を押したときに取得 |

AI モデルの配布元は [Hugging Face の demucs-web-onnx](https://huggingface.co/timcsy/demucs-web-onnx) です。関連ライセンスは [ai ディレクトリ](ai/) にあります。

試聴の出力先を選べるかどうかはブラウザと OS によります。マスターと同じ出力に試聴音が重なる場合があるので、音量を下げて確認してください。

## 開発

HTML、CSS、JavaScript を編集したら Python 3.10 以上で `python3 build.py` を実行します。デモ音源を埋め込んだ `index.html` が生成されます。

AI 機能を追加するには、リリース版から `ai/model.js` と `ai/runtime.js` を同じ位置にコピーします。自分でビルドする場合は Node.js と npm を用意し、プロジェクトのルートで以下を実行します。

```sh
npm ci
curl -fL 'https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx?download=true' -o htdemucs_embedded.onnx
npm run build:ai -- htdemucs_embedded.onnx
```

## Cloudflare Workers

AI 機能を追加した後、`python3 build_workers.py` を実行すると、分割したモデルと公開用のファイルが `relay-rx2/dist` に生成されます。Cloudflare CLI で配信対象を確認するには `cd relay-rx2` の後に `cf deploy dist --dry-run` を実行します。
