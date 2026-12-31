# DJ山DJ男さん-RX-78-2

[ブラウザでプレイ](https://relay-rx2.0xkyosuke.workers.dev/) · 初回のAI分離時に約196MBをダウンロードします。音源の解析は端末内で行います。

ブラウザで動く2デッキのDJコントローラーです。スクラッチ、16個のパッド、ビート同期、エフェクト、録音、Auto Mix を使えます。

Web版では各デッキの CRUSH、DRIVE、GATE、LASER を重ねて使えます。⚡ MAX で4種のエフェクトと4拍目の高速リピートをまとめて有効にし、もう一度押すと元の組み合わせに戻ります。強さは DEPTH で調整してください。

[AIモデル込みのZIPをダウンロード](https://github.com/kyosuke25/relay-rx2/releases/download/v0.2.0/DJ-RX-78-2.zip)して展開し、PCのChromeで `index.html` を開きます。デモ曲が2曲入っているので、まずは AUTO MIX を押してみてください。

リポジトリのクローンや GitHub の「Download ZIP」にはAIモデルと推論ランタイムが含まれません。通常機能はそのまま使えます。起動後の「操作ガイド」にキー操作と各機能の説明があります。音源とキューはページを閉じると消えます。REC で録音を終了するとファイルを保存できます。

## STEMS

通常は簡易分離です。AI STEMS を押すと同梱の HTDemucs がこの端末で解析します。AI ✓ になったら、VOCAL、DRUMS、BASS、OTHER を個別に切り替えられます。推定結果には漏れや音質の変化があります。解析中の数字を押すと中止し、完了後に AI ✓ を押すと結果を削除します。AI 機能を使うときは ai フォルダーを index.html と同じ場所に置いてください。

解析は数GBのメモリを使い、実時間の数倍かかる場合があります。長い曲を多数読み込むとブラウザのメモリが不足することがあります。まず短い曲で試してください。デモはインスト曲のため VOCAL 成分はほとんどありません。

## プレイリスト

Spotify の自分のリストは Web API のアクセストークン、YouTube Music の公開リストは YouTube Data API v3 のキーを使用します。曲名と順番を取得し、手元の音源のファイル名と照合します。同名曲や表記揺れはプルダウンで修正してください。配信音声は取り込みません。ファイルからのアクセスが制限されているキーやブラウザでは取得に失敗することがあります。

## 技術情報

通常機能は Web Audio と AudioWorklet、録音は MediaRecorder を使用します。試聴出力はブラウザとOSが別の出力デバイスの選択を許可した場合に利用できます。試聴音が同じ出力に重なる場合があるので音量を下げて確認してください。

AI 処理には demucs-web 1.0.2、ONNX Runtime Web 1.23.2、HTDemucs を使用しています。ライセンスは ai 内を参照してください。モデルの配布元は https://huggingface.co/timcsy/demucs-web-onnx です。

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
