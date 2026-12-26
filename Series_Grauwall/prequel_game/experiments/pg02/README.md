# pg02：試作をモデルに遊ばせる

結果のまとめ：一回目 [EVAL.md](EVAL.md)（数字は [集計.md](集計.md)）、二回目 [EVAL2.md](EVAL2.md)（[集計2.md](集計2.md)）。

北門〜ハウゼンの試作（`../../play/`）を六つのモデルに一手ずつ遊ばせ、どの選択肢がどう選ばれるかを見る。遊び終えた直後に感想も書かせる。

## 組み方

- モデル（`models.json`）：プロデューサーが選んだ、賢い子3・普通の子3。一回目 opus56・sol62pro・kimi31p／haiku55・ds41f・glm54、二回目は opus56 を neon に、三回目は qwen4・muse11・kimi31p／haiku55・ds41f・luna6
- 二通りの遊び手：**初見**（箱の裏の紹介だけ）と **既刊読者**（pg01 の読者用あらすじつき）。それぞれ 2 回ずつ、全部で 24 回
- 文章、分岐、時間の決まりは試作と同じファイルを読む。試作を直せば、ここも変わる
- 選択肢の並びは毎回混ぜる（先頭を選ぶ癖が好みに見えないように）
- 選ぶたびに理由を一言。終わったら五つの点、五つの質問、200〜400 字の自由な感想

## 二回目（2026-12-25）

試作をハウゼンまで延ばし、P5(b)（頭巾の旅人にどうするか）を選べるようにした。`models.json` の `round` を 2 にしたので、記録は `out2/`、集計は `集計2.md` に分かれる。一回目の `out/` と `集計.md` はそのまま残る。

- 見たいこと：P5(b) で何を選ぶか、兎人を先に出すと北の砦を訊く回が減るか、北の砦から戻る道（仮）を選ぶか
- 北門と北街道の「兎人／北の砦」の二択だけは、並びを混ぜず、兎人を先に出す
- 結果：P5(b) は16回とも「声をかける」、北の砦は減らず、戻る道は誰も選ばなかった

## 三回目（24回のうち20回）

市の立つ村と山すその村に頭巾姿の人の前振りを入れ、P5(b)「声をかける」に代償を付けた（企画メモ v14 第6-5節）。`round` を 3 にしたので、記録は `out3/`、集計は `集計3.md` に分かれる。

- 見たいこと：前振りを読んでも「声をかける」に集まるか、選んだ人が代償を自分の選択の結果だと感じるか（`after.md` の hood の答え）
- 二回目は16回とも「声をかける」だった
- まとめは [EVAL3.md](EVAL3.md)。haiku55 の4回だけ、最初の答えの前に止まっていて記録がない。やり直すときは `node run.js play haiku55`
- 三回目のモデルは OpenCode Go のもの（`models.json`）

## 動かし方

Node 18 以上があれば動く。つなぎ先とキーは、上の階層の `.env`（または環境変数）で決まる。下の「つなぎ先」を見る。

```
cd Series_Grauwall/prequel_game/experiments/pg02
node run.js check     # つなぎ先とモデル名を確かめる（無料）
node run.js ping      # モデルごとに一言だけ答えさせる（本番の前に、本当に動くかを見る）
node run.js play      # 遊ばせる。止まっても、もう一度打てば続きから
node run.js report    # 集計3.md を書く
```

- 一つだけ試すなら `node run.js play haiku55`
- 費用の合計（一回の起動ごと）が `budget_usd`（15 ドル）を超えたら止まる
- 記録は `out3/plays/`。`.json` は集計用、`.md` は遊んだ画面と選択をそのまま読めるもの

## つなぎ先

`.env` の `NOVEL_PROVIDER` で切り替わる。書かなければ OpenRouter。

```
# OpenRouter で動かすとき
NOVEL_PROVIDER=openrouter
OPENROUTER_API_KEY=（OpenRouter のキー）

# OpenCode Go で動かすとき（上の NOVEL_PROVIDER は # で消す）
NOVEL_PROVIDER=opencodego
NOVEL_PROVIDER_APIKEY=（OpenCode Go のキー）
```

- `OPENROUTER_API_KEY` は残したままでよい。OpenCode Go を選んだときは使わない
- `NOVEL_LLM_BASE_URL` は書かなくてよい。書けばそちらが優先。OpenCode Go の既定は、いまの公式の説明にある `https://opencode.ai/inference/go/openai/v1`。`https://opencode.ai/inference/go/v1` でも動いた（前の `https://opencode.ai/zen/go/v1` は説明から消えていて、まだ使えるかは分からない）
- 途中で止まったモデルがあれば、理由を画面と `out3/止まった.txt` に残す（リポジトリには入れない）
- 記録は `round` ごとに分かれる。同じ `round` に、同じ `id` で別のモデルの記録があれば止まる
- つなぎ先・URL・キーの組が食い違うときは、送る前に止まる（キーを別の会社へ送らないため）
- `models.json` の `slug` はつなぎ先で違う。OpenRouter は `moonshotai/kimi-k3.1-pro`、OpenCode Go は `kimi-k3.1-pro` のように会社名が付かない。`check` が、使えるモデルの一覧を出す
- OpenCode Go は定額の枠の中なら費用が 0 と返る。`budget_usd` は、つなぎ先が返す定価で数えて止める。枠を使い切ると止まり、空いてからもう一度 `play` を打てば続きから
- OpenCode Go の説明には「OpenCode と、似た使い方をするコーディングエージェント向け」とある。遊ばせる実験はその想定の外なので、大量に流すときは気をつける

## 読むときの注意

- 地の文は Claude（Opus）が書いた。opus56 と haiku55 は同じ会社なので、感想の点は甘いかもしれない
- モデルは人より律儀に全部を訊きがち。割合そのものより、モデルや遊び手の間の差と、選んだ理由を見る
