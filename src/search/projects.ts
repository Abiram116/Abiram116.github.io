/**
 * What each project and job can say about itself, one answer per kind of
 * question. Every fact here comes from the page, the résumé or the project's
 * own docs. A gap is left as a gap: the box then searches the docs or says it
 * doesn't know.
 */
import type { Link } from './answers.ts';

export type Facet = 'what' | 'role' | 'stack' | 'hard' | 'numbers' | 'why' | 'users' | 'code' | 'cost' | 'how' | 'weak' | 'when';

/** How people ask for each one. "it" stands for the project. */
export const FACETS: Record<Facet, { ask: string; chip: string }> = {
  what: { chip: 'What is %?', ask: 'it|what is it|what it is|about it|what about it|how about it|and it|what does it do|describe it|explain it|summary of it|overview of it|what is it for|more about it|details of it|what was it|it project|what is this it project|what happened at it|introduce it|what is it about|it app|define it|it meaning|purpose of it|what does it mean|what does it actually do|what is it good for|give me a summary of it|it in one sentence|never heard of it|explain it like i am five|explain it like i am 5|explain it simply|explain it to my mum|it in simple words|tldr of it|what is this it thing|what kind of app is it|what kind of thing is it|what is the idea of it|elevator pitch for it|what is it all about|can you describe it|i do not understand it|so it is what exactly|your time at it|tell me about your time at it|what was it like|how was it' },
  role: { chip: 'What did you do on %?', ask: 'what did you do on it|what did you do at it|what did you do there|your role in it|what was your role|what is your role in it|your part in it|what part did you build|your contribution to it|what did you contribute|who built it|who made it|who created it|who developed it|did you build it alone|did you build it yourself|did you make it by yourself|is it a solo project|solo or team|was it a team project|how many people worked on it|who else worked on it|who worked on it with you|team size|which parts are yours|what did you work on in it|what were your responsibilities|what do you do at it|what are you doing at it|your work at it|did you do everything in it|is it your project|did someone help you|was it a group project|did somebody help you with it|how much of it did you do|were you the only one on it|who else works on it|who is the other engineer on it|who is your partner on it|who are you making it with|who made the interface of it|is it yours|is it your game|is it your app|did you do it alone|what was your job on it|what exactly did you do on it|which bits did you do|did you write all of it|who did what on it|how was the work split|did you lead it|are you the only developer of it|what model did you train|what model did you build|what did you train there' },
  stack: { chip: 'What is % built with?', ask: 'what is it built with|what is it made with|what is it made of|what is it written in|which language is it in|what language did you use for it|tech stack of it|stack of it|what stack|what technologies does it use|technologies used in it|which framework does it use|what tools did you use for it|tools used in it|libraries used in it|what model does it use|which llm does it use|what does it run on|what database does it use|which database|where is it hosted|how is it deployed|what engine|is it built in python|backend of it|frontend of it|what is under the hood|what tech did you use|what tech did you use for it|what tech did you use at it|what database is behind it|what did you use to build it|is it made with|what runs it|what engine is it on|which engine|what did you make it with|what is it coded in|what is it running on|what is the backend of it|what is the frontend of it|which ai model is in it|which model powers it|what libraries are in it|what is it programmed in|which cloud does it run on|where does it run' },
  hard: { chip: 'What was hard about %?', ask: 'what was hard about it|hardest part of it|the hard part|what was the biggest challenge|challenges in it|challenges you faced|what problems did you face|what was difficult|difficulties in it|what went wrong|the worst bug|bugs in it|what was tricky|what did you struggle with|what did you learn from it|what mistakes did you make|toughest problem in it|biggest problem with building it|lessons from it|most interesting part of it|what are you proud of in it|obstacles|was it hard|was it difficult|hardest part of building it|what was the worst part|what broke|what surprised you about it|what did it teach you|what made it hard to build|why was it hard|what took the longest|what was the biggest bug in it|what was the most annoying part|what nearly killed it|what gave you trouble|what was the trickiest part|biggest lesson from it|what would have gone wrong' },
  numbers: { chip: 'How well does % work?', ask: 'how well does it work|does it work|does it actually work|is it good|how good is it|how accurate is it|accuracy of it|results of it|what were the results|performance of it|how fast is it|metrics for it|how did you test it|how do you test it|is it tested|tests in it|how do you know it works|evaluation of it|how much memory does it use|how much cpu does it use|is it reliable|benchmarks of it|what did it achieve|outcome of it|impact of it|stats of it|score|how was it evaluated|how was it tested|how reliable is it|is it fast|how do you measure it|does it work well|what score did it get|is it better than notebooklm|is it any good|can i trust it|does it do a good job|how often is it wrong|how often is it right|does it make mistakes|how well does it do|what are its scores|what is its accuracy|how did it perform|did it work' },
  why: { chip: 'Why did you build %?', ask: 'why did you build it|why did you make it|why it|why does it exist|what problem does it solve|what made you build it|where did the idea come from|the idea behind it|motivation for it|inspiration for it|why is it useful|why should i use it|why would anyone use it|what is the point of it|how is it different|what makes it special|why is it better than chatgpt|why not just use chatgpt|how did you come up with it|what is unique about it|what is the reason for it|why bother with it|who is it for|what need does it solve|what made you make it|why another one|why did you decide to build it|what was the reason you built it|why did you start it|what were you trying to fix|who needs it|who would use it|who is it made for|why does it matter|what is the use of it|what is better about it' },
  users: { chip: 'Can I try %?', ask: 'can i try it|can i use it|is it live|is it online|where can i try it|where can i see it|link to it|demo of it|is there a demo|download it|how do i install it|where do i get it|how many users does it have|who uses it|does anyone use it|is anyone using it|is it on the play store|is it released|is it finished|is it out|url of it|website of it|play it|how can i play it|when is it coming out|is it in production|trailer|video of it|when will it be released|is it finished yet|who else uses it|how do i get it|can i play it|is there a trailer|can i download it|how many people use it|how many people use it right now|number of users|does it have real users|is it on the app store|is it on ios|where can i download it|how do i use it|how do i try it|is it available|is it public|can my friends use it|do people use it|is it launched|how do i sign up for it|where is it' },
  code: { chip: 'Where is the code for %?', ask: 'code of it|source code of it|where is the code|show me the code|github link for it|github of it|repo of it|is it opensource|can i see the code|is the code public|link to the repo|is it on github|can i read the code|where is it hosted on github|is the repo public|can i look at the code|where can i see the code|is the source available|can i fork it|link to the code|where is its repo|is it public on github' },
  cost: { chip: 'What does % cost to run?', ask: 'how much does it cost|cost of it|is it free|price of it|what does it cost to run|running costs|do i have to pay for it|does it make money|is it paid|how do you pay for it|hosting cost|how much did you spend on it|do i need to pay|is there a paid version|what does it cost|is it paid or free|does it cost anything|do you pay for it|is it expensive to run|does it cost money to use|is there a subscription|are you charging for it' },
  how: { chip: 'How does % work?', ask: 'how does it work|how it works|architecture of it|how is it designed|how is it structured|explain how it works|what happens inside it|walk me through it|how did you build it|how did you make it|how was it built|how was it made|technical details of it|system design of it|how does it do that|how is it implemented|process|pipeline of it|the approach|how does it do it|how does it decide|what happens when i use it|how does it know|walk me through how it works|what is the architecture|how does it actually work|what is going on inside it|how does it work under the hood|what are the steps in it|how do the parts fit together|what happens behind the scenes|explain the architecture of it|technically how does it work' },
  weak: { chip: 'What is % bad at?', ask: 'what is it bad at|weaknesses of it|limitations of it|what are its limits|what does not work in it|what is missing from it|what would you improve in it|what would you change|what would you do differently|what is next for it|future plans for it|what is wrong with it|downsides of it|flaws in it|known issues|does it have bugs|is it still being worked on|roadmap of it|todo|is it done|what is left to do|what is missing|what does it get wrong|where does it fall short|is it perfect|what can it not do|what are its problems|what is new in it|what is new with it|latest update to it|what will you add to it|what are you adding next|what do you not like about it|where does it fail|what are you still fixing in it|are you still working on it' },
  when: { chip: 'When did you build %?', ask: 'when did you build it|when did you make it|how long did it take|how long did you work on it|how long were you there|when did you work there|when was it made|how old is it|when did you start it|when did it start|when did it end|when does it end|how long is it|duration of it|dates|what year|timeline of it|when did you join|when do you finish there|how long was it|how long was the it internship|how long did it last|when was it|when did it happen|is it over|when did you leave it|when will it end|when did you work on it|when did you finish it|which months|from when to when|how recent is it|how many months did it take|was it recent|how long have you been working on it' },
};

export interface Project {
  id: string; name: string;
  /** other words for it, as a pattern over the plain question */
  is: RegExp;
  /** tech it does use, for "did you use X in it?" */
  uses?: string;
  says: Partial<Record<Facet, { say: string; links?: Link[] }>>;
  link: Link;
  /** what the button says, where "What is %?" would sound odd */
  chips?: Partial<Record<Facet, string>>;
  /** what the docs index calls it */
  docs?: string;
}

const gh = (r: string, t = 'The code'): Link => ({ t, u: `https://github.com/Abiram116/${r}` });

export const PROJECTS: Project[] = [
  {
    id: 'spacelearn', name: 'Space Learn', docs: 'Space Learn', link: { t: 'Space Learn on this site', u: '/#space-learn' },
    is: /\b(?:the |your |new )*(?:spacelearn|space ?lern|study app|capstone(?: project)?|college project|final year project|fsrs app)\b/g,
    uses: 'python fastapi postgres pgvector supabase groq react typescript javascript tailwind gsap vite vitest pytest vercel render bge fastembed sql tiptap katex pydantic html css llm rag embeddings lenis githubactions bandit bayesian fsrs',
    says: {
      what: { say: 'A study app that answers from your own notes and names the page. When you miss a question it works out which idea you mixed up, keeps it on a list until you’ve fixed it, and says what to do next. It was our college capstone, built by two of us.', links: [{ t: 'Try it', u: 'https://space-learn.vercel.app' }] },
      role: { say: 'Two of us built it. I made the model of the student: FSRS-5 scheduling, Bayesian mastery for each topic, the list of your mistakes, and a bandit that learns which style of explanation works for you. I also did the phone app, the interface and motion, performance, and deployment. Nandhitha led retrieval and the evaluation suite.' },
      stack: { say: 'FastAPI in Python, Postgres with pgvector on Supabase, and Groq for the language models. A small BGE model that we run ourselves makes the embeddings. The front end is React and TypeScript, on Vercel.' },
      hard: { say: 'Keeping one scheduler correct in two languages. The review screen shows your next review date before the save reaches the server, so FSRS-5 runs in TypeScript and in Python. A test with 504 cases checks that both always give the same answer.' },
      numbers: { say: '2,826 tests pass across the app and the API, and it costs $0 a month to run. How good the answers are is measured in the evaluation report, which is Nandhitha’s work.', links: [{ t: 'The evaluation', u: 'https://github.com/Abiram116/New-Space-Learn#evaluation' }] },
      why: { say: 'A general chatbot answers the question and forgets you. Space Learn is told what you’re preparing for, how many days are left and what you keep getting wrong, and it only answers from your own notes.' },
      users: { say: 'It’s live, so you can try it now. We haven’t run a user study, and the free tier handles about three answers a minute for everyone together.', links: [{ t: 'Open Space Learn', u: 'https://space-learn.vercel.app' }] },
      code: { say: 'It’s public on GitHub.', links: [gh('New-Space-Learn', 'Space Learn’s code')] },
      cost: { say: '$0 a month. It’s built around free tiers: about three answers a minute for everyone, and 30 a day for each student.' },
      how: { say: 'It reads the headings and pages in your PDFs, searches them by keyword and by meaning, then decides whether your files cover the question at all. If they do, the answer comes with a marker for each source. If they don’t, it says so. That search side is Nandhitha’s work. Mine is what it learns about you from quizzes and reviews.' },
      weak: { say: 'Saying no. When your files don’t cover a question it should refuse, and that’s still its weakest number. We also haven’t load-tested it or run a user study.', links: [{ t: 'Known limitations', u: 'https://github.com/Abiram116/New-Space-Learn#known-limitations' }] },
      when: { say: 'The public code runs from August to November 2026.' },
    },
  },
  {
    id: 'upwise', name: 'UpWise', docs: 'UpWise', link: { t: 'UpWise on this site', u: '/#upwise' },
    is: /\b(?:the |your )*(?:upwise|up ?wize|link app|bookmark(?:s|ing)? app|learning app)\b/g,
    uses: 'tauri rust react typescript javascript kotlin supabase postgres groq motion android whisper vite css html llm githubactions tanstack',
    says: {
      what: { say: 'It’s for the links you save and never open. When I share a video or an article it reads it, says what it teaches and how long it will really take, and reminds me at the hours I tend to follow through. It runs on Windows and Android.' },
      role: { say: 'All of it. UpWise is a solo project.' },
      stack: { say: 'Tauri, with Rust underneath and React and TypeScript on top, so Windows and Android share one codebase. Kotlin for the Android parts, Supabase for the data and Groq for the AI.' },
      hard: { say: 'Reminders. One can fire two days after it was written, about something I’ve already finished, and tapping it could undo that. Now it checks first. The other was Instagram, which hides the video on some reels. Those are judged from the title and description, and the app says so.' },
      numbers: { say: 'It has one user, me, on one phone and one laptop, so there’s no big number to show. The one it tracks for me is how much of what I save gets started, and how much gets finished.' },
      why: { say: 'For years I saved links to a chat with myself. Some weeks it grew by fifty, and I opened maybe three. Saving felt like progress, so I never had to ask whether I’d learned anything.' },
      users: { say: 'It’s built for me: one phone, one laptop, one account. The code is public if you want to look.', links: [gh('UpWise', 'UpWise’s code')] },
      code: { say: 'It’s public on GitHub.', links: [gh('UpWise', 'UpWise’s code')] },
      cost: { say: 'I haven’t written down what it costs. It runs on Supabase and Groq, and I’m its only user.' },
      how: { say: 'I share a link. It pulls the transcript or the text of the article, asks a model what it teaches, and checks that against my goal. Then it goes in a queue, and a reminder suggests it at an hour when I usually learn.' },
      weak: { say: 'Instagram. Some reels don’t give up their video, so it only has the caption to go on. It’s also made for one person, so it has no accounts.' },
      when: { say: 'September to October 2026. It went from the first commit to version 1.5 in under four weeks.' },
    },
  },
  {
    id: 'legion', name: 'Legion Vitals', docs: 'Legion Vitals', link: { t: 'Legion Vitals on this site', u: '/#legion' },
    is: /\b(?:the |your )*(?:legionvitals|legion|hardware monitor|(?:cpu|gpu|system|temperature) monitor)\b/g,
    uses: 'c# dotnet winforms rust ratatui nvml windows',
    says: {
      what: { say: 'A hardware monitor for my Lenovo Legion 5. It shows temperatures, fans, power mode, memory, disk and network, in a Windows dashboard or in a terminal, and it stays out of the way in the tray.' },
      role: { say: 'All of it. Legion Vitals is a solo project.' },
      stack: { say: 'C# and WinForms for the part that reads the sensors and for the dashboard. Rust with ratatui for the terminal app. The readings come from NVML and from Lenovo’s WMI.' },
      hard: { say: 'Not waking the graphics card. Asking it almost anything wakes it up, and asking while it’s awake resets the timer that would put it back to sleep. So it checks the power state first and leaves a sleeping card alone.' },
      numbers: { say: '0.003% of the CPU while it sits in the tray, with 19 MB of memory. With the full dashboard open and every sensor reading, 0.3%.' },
      why: { say: 'I wanted to watch my laptop’s temperatures without the monitor using up the laptop. One that wakes the graphics card just to ask how it is ends up measuring itself.' },
      users: { say: 'It’s tuned to my own laptop, a Legion 5, so it isn’t something to download and run anywhere. The code is public.', links: [gh('Legion-Telemetry', 'Legion Vitals’ code')] },
      code: { say: 'It’s public on GitHub.', links: [gh('Legion-Telemetry', 'Legion Vitals’ code')] },
      cost: { say: 'Nothing. It runs on my own laptop.' },
      how: { say: 'One C# program reads the sensors, and both the dashboard and the terminal app read from it. That way they can never disagree about a number.' },
      weak: { say: 'It’s made for one laptop. The sensor names and zones are tuned to my Legion 5, so another machine would need its own.' },
      when: { say: 'The public code runs from August to November 2026.' },
    },
  },
  {
    id: 'jignasa', name: 'Jignasa', docs: 'Jignasa', link: { t: 'Jignasa on this site', u: '/#jignasa' },
    is: /\b(?:the |your )*(?:jignasa|jigna?sa|jigyasa|jignyasa|jignas|research assistant|local (?:ai )?assistant|pdf (?:chat|assistant|app)|rag (?:project|app|system))\b/g,
    uses: 'python fastapi faiss ollama qwen docling sqlite react typescript javascript bge sentencetransformers ragas duckduckgo docker gsap motion vite css html llm rag embeddings agents githubactions pydantic openai anthropic gemini',
    says: {
      what: { say: 'A research assistant that runs entirely on your own machine. It reads your PDFs and searches the web, and decides on each turn which of those it needs, if any.' },
      role: { say: 'All of it. Jignasa is a solo project: the parsing, the search, the agent loop, the backend and the interface.' },
      stack: { say: 'Python, FastAPI and SQLite, with a local Qwen3 model through Ollama. Docling reads the PDFs, FAISS does the search, and the front end is React.' },
      hard: { say: 'It cited sources that didn’t say what it claimed. I blamed the search first, and I was wrong: the right page was already in the results, and the small model was pointing at a different one. Telling it to match the exact number or name before citing fixed the cases I had. Messy results can still fool it.', links: [{ t: 'The write-up', u: 'https://github.com/Abiram116/Jignasa/blob/master/docs/TECHNICAL.md' }] },
      numbers: { say: 'The right file was in its top five for all 80 of my test questions. About 79% of what it said was backed by its sources, as judged by a small local model, so treat that as rough.', links: [{ t: 'The results', u: 'https://github.com/Abiram116/Jignasa/blob/master/data/evaluations/README.md' }] },
      why: { say: 'Most apps that chat with your documents are a thin layer over somebody else’s service. I wanted to build every layer myself, and keep the documents on my own machine.' },
      users: { say: 'You run it yourself, so I can’t tell who does. There’s a showcase, and the code is public.', links: [{ t: 'The showcase', u: 'https://abiram116.github.io/Jignasa/' }, gh('Jignasa', 'Jignasa’s code')] },
      code: { say: 'It’s public on GitHub.', links: [gh('Jignasa', 'Jignasa’s code')] },
      cost: { say: 'Nothing per message. The model runs on your own machine, and web search goes through DuckDuckGo, which needs no key.' },
      how: { say: 'A short loop in plain Python. On each turn the model either answers or calls a tool, your documents or the web, and it has to give a reason. Every decision goes into a log you can read afterwards.' },
      weak: { say: 'The model is small, so it can misread weak evidence, and it picks the right tool about 10 times out of 12. Web search is DuckDuckGo, which is free but doesn’t find everything.' },
      when: { say: 'The public code runs from May to July 2026.' },
    },
  },
  {
    id: 'gravedash', name: 'Grave Dash', link: { t: 'Grave Dash', u: '/play/' },
    is: /\b(?:the |your )*(?:gravedash|slasher|skeleton game|knight game)\b/g,
    uses: 'godot android',
    says: {
      what: { say: 'A one-thumb slasher for Android. You drag a line, let go, and everything on it falls apart. Dashing is the only way to move. It has five chapters, five bosses and twelve trials so far.', links: [{ t: 'Watch the trailer', u: '/play/' }] },
      role: { say: 'All of it. Grave Dash is a solo project, and I work on it with an AI coding agent.' },
      stack: { say: 'Godot, for Android.' },
      hard: { say: 'I haven’t written about the hardest part. The bit I like most is the bot. It plays whole runs by itself, and it won one trial only 4 times out of 14, so I gave players six more seconds.' },
      numbers: { say: 'Five chapters, five bosses and twelve trials so far. A bot plays whole runs by itself to check the difficulty.' },
      users: { say: 'It’s still being made. You can watch the trailer, and there’s a small playable bit of it on the wall of the Play page.', links: [{ t: 'Go and cut something', u: '/play/' }] },
      code: { say: 'The repo is private, so I can’t link it. The trailer is on the Play page.', links: [{ t: 'Play page', u: '/play/' }] },
      how: { say: 'You draw a line with your thumb, and the knight dashes along it when you let go. I’m making it on my own in Godot, and a bot plays whole runs to check the difficulty.' },
      weak: { say: 'It isn’t finished. So far it has five chapters, five bosses and twelve trials.' },
      why: { say: 'It’s a hobby. I play a lot of action games, so I’m making one. What’s different is how you move: you can only dash along the line you draw, and a kill gives the dash back. Standing still is what gets you killed.' },
    },
  },
  {
    id: 'skyrush', name: 'Sky Rush', link: { t: 'Sky Rush', u: '/play/' },
    is: /\b(?:the |your )*(?:skyrush|flying game|jet game|plane game|dinosaur game|asteroid game)\b/g,
    uses: 'kotlin filament android',
    says: {
      what: { say: 'A flying game for Android, over a dinosaur world with an asteroid on the way. I made it before Grave Dash.', links: [{ t: 'See it', u: '/play/' }] },
      stack: { say: 'Kotlin, with Filament for the 3D.' },
      users: { say: 'There’s a picture of it on the Play page. It isn’t linked for download here.', links: [{ t: 'Play page', u: '/play/' }] },
      code: { say: 'The repo is private, so I can’t link it.' },
    },
  },
  {
    id: 'site', name: 'this site', link: { t: 'The source', u: 'https://github.com/Abiram116/Abiram116.github.io' },
    is: /\b(?:this|the|your|ur|that|these|those)?\s*(?:whole |entire |personal |portfolio )?(?:website|web ?page|webpage|portfolio(?: website| site)?|site|3d (?:wall|tiles?|background|thing|things|stuff|effect|animation|animations)|tile wall|wall|tiles|background(?: animation)?|animations?)\b|\b(?:this|the|your|ur) (?:home ?)?page\b/g,
    uses: 'typescript javascript threejs webgl glsl lenis vite html css githubactions githubpages claudecode',
    says: {
      what: { say: 'The wall behind this page is made of small 3D tiles, about 20,000 of them on a laptop, lit by one sun. Each tile can only tilt, lift and catch the light. That turns out to be enough to draw with.' },
      role: { say: 'I made it with Claude Code. I said what I wanted and threw out a lot of versions, and it wrote most of the code.' },
      stack: { say: 'TypeScript and three.js, with Lenis for the scrolling and Vite to build it. There’s no framework, and GitHub Pages hosts it.' },
      hard: { say: 'Keeping it smooth the first time somebody opens it. One large blurred shadow, or a video that starts in the middle of a scroll, was enough to drop frames. The shadows are now small images, and the videos wait until you stop.' },
      numbers: { say: 'On a computer you can test it yourself: the Play page has three switches that turn the optimisations off, and it shows the time each frame takes on your own device.', links: [{ t: 'Slow this page down', u: '/play/#speed' }] },
      why: { say: 'To get hired. A page about building things should be something I built.' },
      users: { say: 'You’re on it.' },
      code: { say: 'It’s public on GitHub.', links: [{ t: 'This site’s code', u: 'https://github.com/Abiram116/Abiram116.github.io' }] },
      cost: { say: 'Nothing. GitHub Pages hosts it for free.' },
      how: { say: 'The graphics chip draws all the tiles in one go. Tiles that aren’t moving sleep, and rows that leave the screen are used again at the other end. Each picture is only a list of how bright and how high every tile should be.' },
      weak: { say: 'If you find something, please email me what broke and which device you’re on.', links: [{ t: 'Email me', u: 'mailto:sreeabirammandava@gmail.com?subject=Something%20is%20broken%20on%20your%20site' }] },
      when: { say: 'This version is from December 2026.' },
    },
  },
  {
    id: 'omaha', name: 'Omaha Technologies', chips: { what: 'Tell me about Omaha Technologies', when: 'How long is the Omaha internship?' }, link: { t: 'Experience', u: '/#experience' },
    is: /\b(?:omaha(?: tech(?:nologies|nology)?)?|(?:the |your )?(?:current|present|ongoing) (?:internship|job(?! title)|company|role|employer|position)|ai engineer(?:ing)? intern(?:ship)?)\b/g,
    says: {
      what: { say: 'I’m an AI Engineer intern at Omaha Technologies. It’s a six-month remote internship, from October 2026 to March 2027. I haven’t described the work here, so email me about that.' },
      role: { say: 'I’m an AI Engineer intern there. I haven’t described the work on this site, so please ask me by email.' },
      stack: { say: 'I haven’t written about what I use there. Please ask me by email.' },
      when: { say: 'It’s six months, from October 2026 to March 2027.' },
      numbers: { say: 'I haven’t written about results from there. The internship is still going.' },
      hard: { say: 'I haven’t written about the work there yet. Please ask me by email.' },
    },
  },
  {
    id: 'iiith', name: 'IIIT-H iHUB DATA', chips: { what: 'What did you build at IIIT-H?', role: 'What was your part at IIIT-H?', hard: 'What was hard about the IIIT-H work?', how: 'How did the IIIT-H model work?', stack: 'What did you use at IIIT-H?', numbers: 'How well did the IIIT-H model do?', when: 'When were you at IIIT-H?' }, link: { t: 'Experience', u: '/#experience' },
    is: /\b(?:iiith|iiit|(?:the |your )?(?:(?:previous|last|past|old|research|earlier) (?:internship|job|company|role|employer)|first internship)|research intern(?:ship)?|tissue(?: types?)?|hyperspectral (?:project|model|work|imaging|images?)|tissue (?:model|segmentation|project|classification)|segmentation (?:model|project))\b/g,
    uses: 'python pytorch cuda mamba convolutions attention',
    says: {
      what: { say: 'A deep learning research internship at IIIT-H iHUB DATA in Hyderabad, from August to October 2025. I built a PyTorch model that takes a hyperspectral image and labels the tissue at every point in it.' },
      role: { say: 'I built the model. One stream learns shape, the other reads the spectrum, and cross-attention joins the two before it decides which of six kinds of tissue each point is.' },
      stack: { say: 'PyTorch, on several GPUs. 2D and 3D convolutions, Vision Mamba, Unified Focal Loss and 5-fold cross-validation.' },
      hard: { say: 'The data. A photo has three bands of light at each point, and these images had 37. So one part of the model reads the spectrum, another learns shape, and the two are joined before it decides.' },
      numbers: { say: 'I haven’t put the results on this site. Email me and I’ll tell you what I can.' },
      how: { say: 'It’s a segmentation model with two streams. One learns shape, the other reads the 37 bands of the spectrum, and cross-attention joins them before the model labels each point. It’s built from 2D and 3D convolutions and Vision Mamba.' },
      code: { say: 'That code isn’t public.' },
      when: { say: 'August to October 2025, in Hyderabad.' },
    },
  },
];

/** Asked about two of them at once. */
export const PAIRS: Record<string, string> = {
  'jignasa+spacelearn': 'Both answer from your own documents and show where the answer came from. Space Learn is a web app for studying, shared and hosted, and two of us built it. Jignasa runs on your own machine, can search the web too, and is only mine.',
  'jignasa+upwise': 'Jignasa answers questions from your documents and the web, on your own machine. UpWise deals with links: it reads what I save, says what it teaches, and gets me to finish it.',
  'spacelearn+upwise': 'Space Learn starts from your own notes and an exam date, and two of us built it. UpWise starts from links I’ve saved, has one user, and is a solo project.',
  'gravedash+skyrush': 'Sky Rush came first: a flying game I made in Kotlin and Filament. Grave Dash is the one I’m making now, a one-thumb slasher in Godot.',
  'iiith+omaha': 'IIIT-H was a research internship in deep learning, from August to October 2025. Omaha Technologies is the one I’m doing now: six months as an AI Engineer intern, from October 2026 to March 2027.',
};
