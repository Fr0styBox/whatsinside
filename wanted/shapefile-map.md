# Shapefile map (.shp)

Cities, countries and universities give their maps away as shapefiles: borders, rivers, bus stops. You download one, and then you need a big map program just to see what is on it.

**What people would like to see:** the map as a simple drawing with lines, what it holds (points, lines or areas), and how many shapes there are.

## How the file is built

This format is from the time when nobody agreed on the order of bytes, so it uses both. Switch with `f.big()` and `f.little()`.

| Bytes | Order | What it is |
|---|---|---|
| 4 | big | always 9994 |
| 20 | | empty |
| 4 | big | length of the whole file, in pairs of bytes |
| 4 | little | version, 1000 |
| 4 | little | kind: 1 points, 3 lines, 5 areas, 8 groups of points |
| 8 each | little | left, bottom, right, top of the whole map (`f.f64()`) |
| 32 | little | the lowest and highest height and measure, mostly zero |

Then one shape after the other:

| Bytes | Order | What it is |
|---|---|---|
| 4 | big | number of the shape, from 1 |
| 4 | big | length of what follows, from the kind on, in pairs of bytes |
| 4 | little | kind, like above. 0 is an empty one |

All of the following has the small end first.

- **A point** (1) goes on with two numbers of 8 bytes: across and up.
- **A line or an area** (3, 5) goes on with 32 bytes for its edges, 4 for the number of parts, 4 for the number of points, then 4 for each part (the number of its first point, from 0), then 16 for each point. A lake in an island is a second part.
- **A group of points** (8) goes on with 32 bytes for its edges, 4 for the number of points, then 16 for each.

Kinds from 11 to 18 are the same with heights, those from 21 to 28 the same with measures. They start in the same way, and the extra numbers come after the points.

The whole description: [esri.com](https://www.esri.com/content/dam/esrisites/sitecore-archive/Files/Pdfs/library/whitepapers/pdfs/shapefile.pdf)

## Good to know

- Fit the map into about 800 × 600 dots: divide 800 by its width and 600 by its height, and take the smaller number. A map with a single point has a width of zero, so look out for that.
- On a map “up” gets bigger towards the top, in a picture towards the bottom. Turn it over.
- To draw a line between two points, walk along it in small steps and colour each dot. **In a damaged file a point can be light years away**, and then the walk never ends. Leave out points that are outside the edges of the map.
- A single point is best drawn as a small square, or nobody sees it.
- Files with a million points are normal: `const points = f.quiet('Points', () => f.repeat('Point', count, () => f.numbers('Place', 2, 'f64')))` reads them all, but keeps them as one line.
- Only the outlines are needed. Filling the areas would be a nice extra.
- The names of the places are in a second file, the `.dbf` beside it, which can be opened here already.

## Start here

The sample is ready and free to use. What is missing: `story` and `tip` in your own words, your name, and the way through the file.

```js
export default {
  name: 'Shapefile map',
  names: ['*.shp'],
  starts: '00 00 27 0A',
  spot: (f) => f.size === 100 || f.u32big(100) === 1,
  shelf: 'Maps and sport',
  story: 'What is this kind of file, which program makes it, and where do people come across it? Write two to four sentences, for somebody who has never heard of it.',
  tip: 'What can people do with it? For example: which program opens it.',
  sources: ['https://www.esri.com/content/dam/esrisites/sitecore-archive/Files/Pdfs/library/whitepapers/pdfs/shapefile.pdf'],
  by: 'your-github-name',

  // f reads the file from the start to the end. show puts things on the page.
  read(f, show) {
    f.big().u32('Signature', 'Always 9994.')

    f.unknown(f.left) // take this away when you know what comes next
  },

  samples: [
    {
      name: 'two-islands.shp',
      about: 'Two invented islands, one of them with a lake, worked out with a few lines of Python for this page.',
      expect: ['Shapes: 2', 'areas', '(picture'],
      data: `gz:
H4sIAAAAAAACA2NgUOdiwA6+vGBmYGDFEP6wH0LrOUBoJQcGwoCRgYGhCrdZKnCzmBgYGHigsuwEjZWA6hNAcwuMlnFANZ/BAVUfzH50wOGASkug6ZdBs1cE
TR2KfpCXHBB+10ALLz24WlAgoYYRTO0HewithWa+Hpq7dNDMRugHAD+pgwboAQAA`,
    },
    {
      name: 'bus-stops.shp',
      about: 'Five invented bus stops on the same two islands.',
      expect: ['Shapes: 5', 'points', '(picture'],
      data: `gz:
H4sIAAAAAAACA2NgUOdiwA4qXjAzMDDCuR/sUWktBwgt58BAGICM4cJhFhOqHAPUPBEQzYwqJ4JsJwuqnAJUjgNEs6LKwdzK4AAANYQeEfAAAAA=`,
    },
  ],
}
```
