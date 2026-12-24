# The course file

A course has units, a unit has lessons, a lesson has pages, and a practice page has activities.

Ids are left out below. The script adds them to units, lessons, reading pages, practice pages, activities, `matching` pairs, `categorize` items and `scenario` scenes. If you write a file without the script, give each of those an `id` that isn't repeated in the course.

Positions such as `correctIndex` count from 0.

## Course

```json
{
  "title": "How to Read a Dog: What They're Saying Without Words",
  "courseType": "general",
  "cover": { "art": "paw", "color": "yellow" },
  "units": [
    {
      "title": "The basics",
      "lessons": [
        {
          "title": "The whole dog, not just the tail",
          "pages": [
            {
              "kind": "written",
              "written": {
                "title": "A wag is not a smile",
                "markdown": "Most of us learn one rule about dogs: a wagging tail means a happy dog.\n\nIt's the rule that gets people bitten."
              }
            },
            {
              "kind": "interactive",
              "practice": {
                "title": "Wags",
                "activities": [
                  {
                    "type": "multipleChoice",
                    "question": "A dog's tail is high, stiff and quivering. What is it?",
                    "options": ["Happy", "On alert", "Sleepy"],
                    "correctIndex": 1,
                    "explanation": "Stiff means tense, wherever you see it on a dog."
                  }
                ]
              }
            }
          ]
        }
      ]
    }
  ]
}
```

- `title`: anything after a colon becomes the subtitle on the cover.
- `courseType`: `"programming"` or `"general"`.
- `cover` is optional. Colors: yellow, red, green, blue, purple. Drawings:
  - Code: loop, grid (tables), nested, dots (lists), lambda, database, network, chip (AI), browser, code
  - Numbers: graph (economics), coin (money), bars (statistics), shapes (math)
  - Science and nature: atom (physics), flask (chemistry), virus (biology), heart (health), leaf, paw (animals), moon (space)
  - People and arts: globe (places), speech (languages), music, palette (art), camera, food, ball (sport), column (history), scales (law), quill (writing)
  - `letter`: the title's first letter, when nothing fits

## Reading pages

`markdown` can hold lists, tables, links, fenced code, math between `$$`, and callouts:

```markdown
> [!TIP]
> Also NOTE, WARNING and IMPORTANT. Keep the first line plain text.
```

A single `$` is a dollar sign. There are no pictures of your own to upload, so don't refer to any.

## Activities

Each one can also have `explanation`, shown afterwards, and `description`, a line of instructions that's rarely needed. Bold, italics and `code` work in all of their text.

### scenario

"What would you do?" 1 to 5 scenes, each with 2 to 4 choices. The best choice leads to the next scene, so write each scene as if it was picked. Choices are shuffled.

```json
{
  "type": "scenario",
  "setup": "You're at a friend's barbecue. A neighbor walks in with a dog you've never met.",
  "scenes": [
    {
      "text": "Its tail is wagging fast, but its mouth is shut and it's staring at you.",
      "choices": [
        { "text": "Reach out and pet it", "outcome": "It goes stiff and growls. The tail was the only friendly part." },
        { "text": "Look away and give it room", "outcome": "It sniffs the grass. You took the pressure off." }
      ],
      "correctIndex": 1
    }
  ],
  "explanation": "The rest of the body told you what the tail didn't."
}
```

### spotMistake

"Find the mistake." 3 to 8 sentences that read as one passage, exactly one of them wrong. `correction` is that sentence put right.

```json
{
  "type": "spotMistake",
  "segments": ["Water expands when it freezes.", "That makes ice denser than water.", "So ice floats."],
  "mistakeIndex": 1,
  "correction": "That makes ice less dense than water.",
  "explanation": "The same water takes up more room, so each piece weighs less for its size."
}
```

### estimate

"Take a guess." The answer has to be between `min` and `max`, not at an end. A guess within `tolerance` counts, and about 5% of the slider is fair. Don't put the answer in the middle, where the slider starts. Leave `unit` out for a year. `"$"` and `"%"` are placed correctly.

```json
{
  "type": "estimate",
  "question": "How many bones does an adult have?",
  "min": 50,
  "max": 500,
  "step": 1,
  "answer": 206,
  "tolerance": 20,
  "unit": "bones",
  "explanation": "Babies have more. Some fuse as you grow."
}
```

### multipleChoice

2 or more options. `passage` is optional markdown above the question, for a quote or a small table. Options are **not** shuffled, so vary where the right one is.

```json
{
  "type": "multipleChoice",
  "passage": "> The cat sat on the mat.",
  "question": "Which word is the verb?",
  "options": ["cat", "mat", "sat"],
  "correctIndex": 2,
  "explanation": "It's what the cat did."
}
```

### matching

Each definition fits only one term. 3 to 6 pairs work well. Shuffled.

```json
{
  "type": "matching",
  "pairs": [
    { "term": "I", "definition": "Home" },
    { "term": "IV", "definition": "Away from home" },
    { "term": "V", "definition": "Leaning toward home" }
  ],
  "explanation": "Listen for it in the next song you hear."
}
```

### ordering

3 to 8 items in the **right** order. They're shuffled for the learner. `basis` finishes "Put these in order: ...", and there must be only one right order.

```json
{
  "type": "ordering",
  "basis": "earliest to latest",
  "items": ["The printing press", "The telegraph", "The telephone"],
  "explanation": "Each one made news travel faster."
}
```

### categorize

2 to 4 categories, 3 to 8 items. An item's `category` repeats the category word for word.

```json
{
  "type": "categorize",
  "categories": ["Solid", "Liquid"],
  "items": [
    { "text": "Ice", "category": "Solid" },
    { "text": "Honey", "category": "Liquid" },
    { "text": "Glass", "category": "Solid" }
  ],
  "explanation": "Glass really is a solid. Old windows aren't dripping."
}
```

### numeric

"Work it out." The question holds every number needed. Set `tolerance` if the answer is rounded. Say the unit in the question or in `unit`.

```json
{
  "type": "numeric",
  "question": "You have $200 at 10% a year. How much is there after two years?",
  "answer": 242,
  "tolerance": 0,
  "unit": "dollars",
  "explanation": "200 + 20 = 220, then 220 + 22 = 242."
}
```

## Code pages

A code page takes the place of a practice page: `"kind": "code"`. Learners write the function and run it against `testSuite`. They may skip it.

```json
{
  "kind": "code",
  "practice": {
    "type": "function",
    "title": "Add them up",
    "language": "python",
    "functionSignature": "total(numbers)",
    "description": "Return the sum of the numbers. An empty list gives 0.",
    "testSuite": [
      { "input": [[1, 2, 3]], "expectedOutput": 6 },
      { "input": [[]], "expectedOutput": 0 }
    ],
    "referenceSolution": "def total(numbers):\n    return sum(numbers)"
  }
}
```

- `language`: `"javascript"` or `"python"`.
- `functionSignature` is a plain call: a name and parameters.
- `input` is the list of arguments, so one list argument is a list inside a list.
- Results are compared as JSON, so return numbers, text, lists, or objects. No tuples, sets, or functions as arguments.
- Include an edge case, and have `description` say what to return for it.
- `referenceSolution` is only for the script, which runs it and removes it.
