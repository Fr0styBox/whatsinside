# Adding to What’s inside?

You are welcome here, also if this is your first pull request ever. A reader for a new kind of file is one small JavaScript file, mostly 30 to 100 lines, and a good way to spend an evening.

## In your browser, with nothing to install

1. Open the [workshop](https://matrixlolz.github.io/whatsinside/workshop/). Pick a kind from the list **“Or take one that is waiting”**, which comes with a sample and a description of the format, or bring a file of your own. Either way the start of the reader is written for you.
2. Say what the bytes are, one after the other. The X-ray below the code fills with colour while you type, and a list tells you what is still missing.
3. When the list is empty, press **Send it to the project**. GitHub opens with your file in it. The first time it asks for a copy of your own: press **Fork this repository**. Then **Commit changes**, **Propose changes**, **Create pull request**.

The same check runs again on GitHub and explains itself in plain words. Then a person looks at it. After the merge your kind has its own page, with your name on it, a few minutes later.

[docs/READERS.md](docs/READERS.md) explains everything a reader can do. For an example, look at [recycle-bin.js](kinds/recycle-bin.js) (short) or [doom-wad.js](kinds/doom-wad.js) (with pictures).

## What to pick

- **A kind of file you know**, because you have some, or because you know the program that makes them. That is the best one.
- **A kind that is waiting.** The folder [wanted/](wanted) has a description, a sample and the first lines for each of them. Most have an [issue](https://github.com/matrixlolz/whatsinside/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) too: write a comment there, so that nobody does the same one twice.
- **A reader that is already here** and doesn’t know everything yet, or gets your file wrong.

## On your own computer

You need [Node](https://nodejs.org) 20 or newer. There is nothing to install after that. Press **Fork** on GitHub first, which makes a copy of your own.

```
git clone https://github.com/YOUR-NAME/whatsinside
cd whatsinside
node whatsinside.js new                        # kinds that are waiting for somebody
node whatsinside.js new quake-pak              # one of them: makes kinds/quake-pak.js, sample included
node whatsinside.js new my-kind file.xyz       # or a kind of your own, with your file as the sample
node whatsinside.js check quake-pak            # what your reader finds in the sample, and what is missing
node whatsinside.js file.xyz --bytes           # what your reader says about a file
npm start                                      # the website, with your reader on it
npm test                                       # everything
```

`npm test` stays red until your reader is complete. Then `git add`, `git commit` and `git push`, and GitHub shows a button that makes a pull request out of it. The description in `wanted/` can stay, it leaves the website by itself.

## What gets merged

- **It tells people something.** First what is in the file, in words a neighbour would understand. Then the bytes.
- **It is honest.** Bytes that nobody understands are read with `f.unknown()`. They stay black on the X-ray, and that is fine. 60% has to be explained.
- **It comes from open knowledge.** Link to the description of the format in `sources`. Work from documentation, open source code whose licence allows it, or your own detective work. No leaked papers, please, and nothing that breaks a copy protection.
- **The sample is yours to give.** Make a small one yourself, or take one that is free to share. No parts of real games, songs or books, and nothing private: real names, addresses and places don’t belong in it. It becomes part of the project, under the [MIT licence](LICENSE), like your code.
- **One kind for each pull request**, so that each can be looked at properly. Add as many as you like, one after the other.

Using an AI tool to help is fine. Try the reader on a real file yourself before you send it, and say in the pull request that you used one and what you tried.

## Things other than readers

The engine (`engine/`), the tool (`whatsinside.js`, `lib/`) and the website (`site/`, `scripts/`) have room for you too, and there are issues for them. It is plain JavaScript with no build step and no packages, and it should stay that way. Something new for the command line goes into `lib/`, with a line in the help text and a test in `test/tool.test.js`. There is no tool that nags about style: write it like the code around it. For something big, open an issue first, so that nobody works for nothing.

## If you get stuck

Open the pull request anyway and say where. A reader that is half done is easier to help with than a question.
