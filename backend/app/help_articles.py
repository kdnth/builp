"""Everything the help chat can say.

The model only picks which of these to show (see app/routers/help.py), so an
answer that isn't written here can't be given. When builp changes, change the
matching article. `covers` is for the model and is never shown.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class HelpArticle:
    question: str
    covers: str
    answer: str
    # Where to go next: button text and a path on the site.
    link: tuple[str, str] | None = None
    # Offered as a button before anyone types.
    starter: bool = False


HELP_ARTICLES: dict[str, HelpArticle] = {
    "hello": HelpArticle(
        question="Hello",
        covers="A greeting or thanks with no question in it.",
        answer="Hi! Ask me anything about how builp works.",
    ),
    "what_is_builp": HelpArticle(
        question="What is builp?",
        covers="What the site is, who it is for, what this chat can do.",
        answer=(
            "Tell builp what you want to learn and it writes you a course, with "
            "lessons to read and practice to try. You can also read the courses "
            "other people have made."
        ),
        link=("See the courses", "/explore"),
    ),
    "course_topics": HelpArticle(
        question="What can I make a course about?",
        covers=(
            "Kinds of courses, subjects, and whether some particular topic can "
            "be a course: school subjects, hobbies, music, languages, work skills."
        ),
        answer=(
            "Nearly anything you can learn by reading and practicing: history, "
            "science, music theory, a new language, cooking, personal finance. "
            'Pick "Programming" for JavaScript or Python, or "Other subject" for '
            "everything else."
        ),
        link=("Make a course", "/courses/generate"),
        starter=True,
    ),
    "topics_not_allowed": HelpArticle(
        question="What can't I make a course about?",
        covers="Refused or blocked topics, content rules, why a topic was turned down.",
        answer=(
            "We don't make courses that help someone cause harm, sexual content, "
            "or courses that attack people. We also can't advise on your own "
            "medical, legal or money situation, but a course on the subject itself "
            "is fine. If we turn a topic down, it doesn't use your free course."
        ),
    ),
    "programming_languages": HelpArticle(
        question="Which programming languages can I learn?",
        covers="Coding languages, code exercises, running code, other languages.",
        answer=(
            "JavaScript and Python. In those courses you can write code and run it "
            "right on the page. You can still ask for a course about another "
            'language under "Other subject", but you won\'t be able to run that '
            "code here."
        ),
        link=("Make a course", "/courses/generate"),
    ),
    "practice_types": HelpArticle(
        question="What games and practice are there?",
        covers=(
            "Games, activities, exercises, quizzes, practice types, and how to "
            "choose them."
        ),
        answer=(
            "There are nine kinds:\n"
            "- Pick one: choose the right answer\n"
            "- Match them up: pair each word with its meaning\n"
            "- Put these in order: arrange the steps\n"
            "- Sort these into groups: decide what goes where\n"
            "- Work it out: answer with a number\n"
            "- What would you do?: make choices in a short story\n"
            "- Find the mistake: tap the sentence that's wrong\n"
            "- Take a guess: slide to a number and see how close you got\n"
            "- Write a function: write real code and run it\n"
            "Each lesson uses the ones that suit it. If you'd like more of one kind, "
            'say so under "Anything to add or skip?" when you make a course.'
        ),
        starter=True,
    ),
    "make_a_course": HelpArticle(
        question="How do I make a course?",
        covers=(
            "Steps to create a course, the options on the form, level, notes, how "
            "long it takes, leaving the page while it is written."
        ),
        answer=(
            'Open "Make a course", say what it should teach and who it\'s for, then '
            'press "Make my course". "More options" lets you set the level, your '
            "goals, and anything to add or skip. It takes a minute or two, and you "
            "can leave the page while it's being written."
        ),
        link=("Make a course", "/courses/generate"),
        starter=True,
    ),
    "course_length": HelpArticle(
        question="How long can a course be?",
        covers="Number of units and lessons, course size, shorter or longer courses.",
        answer=(
            "We'll pick a length that suits your topic, up to 20 lessons. If you'd "
            "rather choose, look under More options, where you can have up to 10 "
            "units with up to 8 lessons in each."
        ),
    ),
    "cost": HelpArticle(
        question="Is it free?",
        covers=(
            "Price, payment, subscriptions, daily limit, free course, wanting more "
            "than one course a day, using an Anthropic API key."
        ),
        answer=(
            "Yes. You can make one free course every 24 hours, and reading courses "
            "is always free. If you have your own Anthropic API key, you can use it "
            "to make more. Anthropic bills you for those, and we never save your key."
        ),
        starter=True,
    ),
    "course_failed": HelpArticle(
        question="My course didn't get made. Now what?",
        covers=(
            "Course failed, got stuck or stopped partway, an error while making a "
            "course, whether a failed try uses the free course, being told to wait."
        ),
        answer=(
            "Try again. A course that fails doesn't use up your free one. After a "
            "few failed tries in a day we'll ask you to take a break. If it keeps "
            "happening, send us a message below and we'll look into it."
        ),
    ),
    "mistakes": HelpArticle(
        question="Can I trust what a course says?",
        covers="Accuracy, wrong facts or answers in a lesson, who writes the lessons.",
        answer=(
            "AI writes the lessons, so mistakes can slip in. Check anything "
            "important somewhere else. If it's your course, you can fix it "
            "yourself. If it's someone else's, open the lesson and tap the bug icon "
            "to tell us."
        ),
    ),
    "edit_course": HelpArticle(
        question="Can I change a course?",
        covers=(
            "Editing or fixing lessons, titles, units, practice or tags, and "
            "editing someone else's course."
        ),
        answer=(
            'You can change any course you made. Open it and press "Edit course" '
            "to change the words, the practice, or the order. Only the person who "
            "made a course can edit it."
        ),
    ),
    "change_cover": HelpArticle(
        question="Can I change a course's cover?",
        covers="Cover picture, color, uploading an image.",
        answer=(
            'Yes, if you made the course. Open it and tap "Change the cover" to '
            "pick another picture or color. You can't upload your own picture. If "
            'you\'ve already shared the course, press "Share" again to send a link '
            "with the new cover. Messages you've sent may keep the old one."
        ),
    ),
    "delete_course": HelpArticle(
        question="How do I delete or remove a course?",
        covers="Deleting a course you made, taking a saved course off the shelf.",
        answer=(
            'Open the course. If you made it, press "Delete". It goes away for '
            "everyone, and we'll offer you a copy first. If you saved someone "
            'else\'s, press "Remove from My Courses".'
        ),
    ),
    "who_sees_courses": HelpArticle(
        question="Who can see the courses I make?",
        covers=(
            "Privacy of courses, making a course public or private, unlisted "
            "courses, sharing with only some people, who can find a course."
        ),
        answer=(
            "Only you, until you change it. The people who run builp can also open "
            "a private course. To change it, open your course and press the button "
            "that says who can see it:\n"
            "- Private: only you\n"
            "- Anyone with the link: people you send the link to. It isn't in "
            "Explore, but they can pass the link on\n"
            "- Public: anyone, and it shows up in Explore with your author name\n"
            "If you make a course private again, people who saved it can't open it "
            "anymore. Your progress and favorites are only for you."
        ),
        link=("Go to my courses", "/"),
    ),
    "locked_course": HelpArticle(
        question="Why is my course locked?",
        covers=(
            "A locked course, a course the people who run builp made private, not "
            "being able to share or publish your own course, appealing a lock."
        ),
        answer=(
            "The people who run builp made it private. You can still read and edit "
            "it, but you can't share it. To ask why, or to ask us to unlock it, "
            'open the course and press "Ask about this". You can also pick "Locked '
            'course" in the form below.'
        ),
        link=("Go to my courses", "/"),
    ),
    "share_course": HelpArticle(
        question="How do I share a course?",
        covers=(
            "Sending a course to a friend by text message, email or another app, "
            "copying the link to a course, sharing someone else's course, a shared "
            "link that doesn't open."
        ),
        answer=(
            'Open the course and press "Share". We\'ll write a short message with '
            "the link in it, and you choose how to send it. A course you made "
            "starts out private, so we'll ask whether to open it to anyone with "
            "the link or to everyone. People you send it to need a free account to "
            "read the lessons."
        ),
    ),
    "course_authors": HelpArticle(
        question="Whose name is on a course?",
        covers=(
            "Author names, changing or hiding your name, the verified badge or "
            "check mark next to a name, getting verified."
        ),
        answer=(
            "The person who made it. Yours starts as your first name, and you can "
            'change it: open a course you made and press "Change name". A check mark '
            "means the course comes from the people who run builp."
        ),
    ),
    "find_courses": HelpArticle(
        question="How do I read someone else's course?",
        covers="Finding, searching, saving and starting existing courses.",
        answer=(
            'Look through Explore, open one you like, and press "Save to My '
            "Courses\". You'll need an account so we can keep your place."
        ),
        link=("Open Explore", "/explore"),
    ),
    "progress": HelpArticle(
        question="How does progress work?",
        covers=(
            "Finishing lessons, locked units or lessons, the Next button not "
            "working, progress across devices."
        ),
        answer=(
            "Finish the practice on a page to turn it, and finish a lesson to open "
            "the next one. The next unit opens when you've finished the one before. "
            "Your place is saved to your account, so you can pick it up on another "
            "device."
        ),
    ),
    "stuck_on_practice": HelpArticle(
        question="I can't get past a question. What do I do?",
        covers="Stuck on an exercise, seeing or skipping the answer.",
        answer=(
            'After three tries, a "Show me the answer" button appears, and you can '
            "carry on from there. Coding practice never holds you back, so you can "
            "skip it."
        ),
    ),
    "shelf": HelpArticle(
        question="How do my shelf and favorites work?",
        covers=(
            "My courses page, favorites, putting books on display, spines and "
            "covers, bookmarks."
        ),
        answer=(
            "Your latest book sits at the front, next to up to three favorites. Tap "
            "the star on a book to put it on display. On a computer, click a book's "
            "spine to take it off the shelf, or switch to covers."
        ),
        link=("Go to my courses", "/"),
    ),
    "dark_pages": HelpArticle(
        question="Can I read on a dark page?",
        covers="Dark mode, light mode, colors, theme.",
        answer=(
            "Yes. In a lesson, use the moon at the top of the page, or open the menu "
            "on a phone. Only lesson pages change."
        ),
    ),
    "download_upload": HelpArticle(
        question="Can I download or upload a course?",
        covers="Exporting, backups, files, writing your own course, PDF, printing.",
        answer=(
            'Every course page has a "Download" button that saves the course as a '
            'file. You can add that file back, or one you wrote, with "Upload" on '
            "My courses. The file is for builp, so it isn't something to print."
        ),
        link=("Upload a course", "/courses/new"),
    ),
    "course_skill": HelpArticle(
        question="Can Claude write a course file for me?",
        covers=(
            "The course-writing skill, using your own Claude account or Claude "
            "Code, turning your notes or a document into a course, writing a "
            "course outside builp."
        ),
        answer=(
            "Yes, if you have a Claude account. Claude is an AI assistant made by "
            "Anthropic, and our skill teaches it to write courses for builp, from "
            "just a topic or from your own notes. Download the skill from the "
            "upload page, add it to Claude, and ask for a course. Then upload the "
            "file it gives you."
        ),
        link=("Get the skill", "/courses/new"),
    ),
    "phone": HelpArticle(
        question="Is there an app for my phone?",
        covers="Phones, tablets, iPhone, Android, app stores, which devices work.",
        answer=(
            "There's no app to install. builp works in the browser on your phone, "
            "tablet or computer. Sign in with the same account and your place comes "
            "with you."
        ),
    ),
    "account": HelpArticle(
        question="Do I need an account?",
        covers="Signing up, signing in, what works without an account.",
        answer=(
            "You can look through courses without one. You need a free account to "
            "read lessons, keep your place, and make your own."
        ),
        link=("Sign up", "/sign-up"),
    ),
    "password": HelpArticle(
        question="I can't sign in. What do I do?",
        covers="Forgotten password, resetting it, missing verification email.",
        answer=(
            "If you forgot your password, you can reset it by email. If an email "
            "from us doesn't show up, check your spam folder. Still stuck? Send us "
            "a message below."
        ),
        link=("Reset my password", "/forgot-password"),
    ),
    "contact": HelpArticle(
        question="How do I reach a person?",
        covers=(
            "Reporting a bug, giving feedback, suggesting an idea, contacting the "
            "people who run builp, deleting an account."
        ),
        answer=(
            "Use the form below, or tap the bug icon at the top of any page. Leave "
            "your email if you'd like a reply."
        ),
    ),
}
