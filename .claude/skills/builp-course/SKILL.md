---
name: builp-course
description: Write a complete, interactive course for builp (builp.kdnth.co) as a file ready to upload, with short lessons, games, quizzes, and runnable code practice, checked before it's handed over. Use this whenever someone wants to make, write, draft, extend, or fix a builp course or course file, or asks to turn notes, a document, a syllabus, or something they know into a course, lessons, or a learning game for builp, even if they don't say "skill" or mention the file format. Not for slide decks, essays, or courses on other platforms.
license: Free to use for writing courses. Terms in LICENSE.txt
---

# Writing a builp course

builp courses are read like small paperbacks. A lesson is a few short pages, and each page of reading is followed by a page of practice. The learner can't turn the page until the practice is done, so practice that is unclear or unfair doesn't only annoy people, it stops them.

You produce one JSON file. `scripts/finish_course.py` fills in ids, finds mistakes, and writes the file to upload.

## 1. Settle what it is

You need three things: what it teaches, who it's for, and how long it should be. Work them out from what the person said, and ask only about what's missing and would change the course, in one message. If they gave you notes or a document, that is the source: teach what it says, and tell them where you had to add to it.

If length wasn't mentioned, write 2 units of 3 lessons. It's enough to feel like a course and short enough to finish.

## 2. Plan before writing

Decide, for each lesson, the one thing the learner can do afterwards that they couldn't before. Each lesson may only rely on earlier ones. Show the person the outline in a few lines so they can steer, then keep going unless they asked to approve it.

Look for the **surprise** in the subject: the common belief that's wrong, or the thing nobody notices. Good lessons are built around one. "A wagging tail doesn't mean a happy dog" is a lesson. "Introduction to tails" is a chapter heading.

## 3. Write

Read `references/format.md` first. It has the shape of the file and an example of every kind of practice.

**Reading pages**
- One idea each, about 80 to 250 words. Start with something concrete, then the idea, then why it matters.
- Write like a friend who knows the subject. Short sentences, "you", real names, places and amounts. Define a word the first time you use it.
- Leave out openers like "In this lesson we will" and summaries of what was just said.
- The page's title is shown above it, so don't repeat it as a heading.

**Practice pages**
- One to three activities, testing only what's been taught so far.
- Every activity needs exactly one answer that can be defended. If a sensible learner could argue for another, rewrite it.
- Vary them. Pick the kind that fits what's being learned:

| To practise | Use |
| --- | --- |
| Judgement, or dealing with people | `scenario` |
| Spotting a common misunderstanding | `spotMistake` |
| A feel for size, time or amount | `estimate` |
| Steps, or events in time | `ordering` |
| Telling similar things apart | `categorize` |
| Words and their meanings | `matching` |
| Working something out | `numeric` |
| One clear question | `multipleChoice` |
| Writing real code | a code page |

- Wrong answers should be things a real beginner would think. Silly ones give the answer away, and so does a right answer that's longer than the rest or always in the same place.
- In a `scenario`, let every choice have a believable consequence. That's what teaches. A poor choice shouldn't be scolded, only followed by what would happen.
- Write an `explanation` for every activity. It's read after answering, so add something instead of repeating the answer.

**Code pages** exist for JavaScript and Python only. Include `referenceSolution`: the script runs it against your tests and leaves it out of the finished file. For any other language, show code in the reading and practise with the other activities.

Save your work as `draft.json`. For a long course, write it in pieces so that a mistake doesn't cost you all of it.

## 4. Check

```bash
python scripts/finish_course.py draft.json
```

The path is relative to this skill's folder. It prints **errors**, which would break the course, and **suggestions**, which are signs of weak practice. Fix every error. Weigh each suggestion, since sometimes the course is right. Run it again until there are no errors. It then writes a file named after the title.

If you can't run scripts here, go through the rules in `references/format.md` by hand, add an id to everything the format says needs one, and tell the person the file hasn't been checked.

The script can't tell whether the course is *true*, so do that yourself. Work every `numeric` and `estimate` answer out again from the question alone. Reread each fact as a sceptical expert would, and look up what you're unsure of if you can. Take out what you can't stand behind.

## 5. Hand it over

Give them the file, and tell them:
- to upload it at https://builp.kdnth.co/courses/new, signed in
- that only they can see it at first, and "Share" on its page opens it to people with the link or to everyone
- any facts you weren't able to confirm, by lesson

They can change anything afterwards with "Edit course", so small fixes don't need a new file.

## Changing an existing course

People can get a course's file with the "Download" button on its page. Keep every id that's already there and leave ids off anything new. Uploading always makes a new course, so for a few small changes, tell them "Edit course" is easier, and that it keeps readers' progress.
