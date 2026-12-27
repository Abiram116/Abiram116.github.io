/**
 * "Do you know X?" answered with where X was used. Every yes names the project
 * it can be checked in. Every no says what the nearest thing is, and that it
 * only speaks for this site.
 */
export interface Skill {
  id: string;
  /** ways to write it, as they look after `plain()` */
  names: string;
  say: string;
  /** used somewhere on this site, or not */
  yes: boolean;
  /** how it's written in a sentence, when that isn't obvious */
  as?: string;
  /** what the button for it says */
  chip?: string;
  /** true when the plain word is too common to count without "know", "use" or the like */
  shy?: boolean;
}

const yes = (id: string, names: string, say: string, more: Partial<Skill> = {}): Skill => ({ id, names, say, yes: true, ...more });

const HAVE: Skill[] = [
  yes('python', 'python', 'Yes, it’s what I use most. The backends of Space Learn and Jignasa are Python, and so was the PyTorch work at IIIT-H.'),
  yes('typescript', 'typescript', 'Yes. The front ends of Space Learn, UpWise and Jignasa are TypeScript, and so is this site.'),
  yes('javascript', 'javascript|ecmascript', 'Yes, written as TypeScript. That covers the front ends of Space Learn, UpWise and Jignasa, and this site.'),
  yes('pytorch', 'pytorch|torch', 'Yes. I built and trained a segmentation model in PyTorch at IIIT-H, on several GPUs.'),
  yes('tensorflow', 'tensorflow|keras', 'Once, in an older project: a small network that reads handwritten digits. The bigger model, at IIIT-H, was PyTorch.', { as: 'TensorFlow' }),
  yes('cuda', 'cuda|gpu training|gpu programming|multi gpu|distributed training|mixed precision', 'I trained on several GPUs at IIIT-H, through PyTorch. I haven’t written CUDA kernels.', { as: 'CUDA' }),
  yes('vision', 'computer vision|image processing|image segmentation|image classification|opencv|cnn|cnns|convolutions|object detection|yolo|vision transformer', 'Yes, from my internship at IIIT-H: a segmentation model for hyperspectral images, with 2D and 3D convolutions and Vision Mamba.'),
  yes('nlp', 'nlp|natural language processing|language processing', 'Yes, mostly through retrieval and language models. Space Learn and Jignasa both answer questions from documents.'),
  yes('dl', 'deep learning|neural networks?|transformers?', 'Yes. My research internship at IIIT-H was deep learning: a two-stream segmentation model in PyTorch.'),
  yes('ml', 'machine learning', 'Yes. I trained a segmentation model at IIIT-H, and Space Learn has a Bayesian model of what each student knows and a bandit that learns how they like things explained.'),
  yes('rl', 'reinforcement learning', 'A small piece of it. Space Learn has a bandit that learns which style of explanation works for each student. I haven’t trained agents with it.'),
  yes('stats', 'statistics|probability|bayesian|mathematics|maths|math|linear algebra', 'Enough to build with. The student model in Space Learn uses Bayesian mastery for each topic and Thompson sampling.', { shy: true }),
  yes('rag', 'rag|retrieval augmented generation|retrieval', 'Yes, it’s most of what I build. I wrote every layer of it in Jignasa: parsing, chunking, search and citations. In Space Learn, retrieval is Nandhitha’s part.'),
  yes('agents', 'agents?|agentic(?: ai)?|ai agents?|tool calling|function calling|react loop|multi agent|multi agents', 'Yes. Jignasa’s agent loop is mine, in plain Python: it picks a tool on every turn, gives a reason, and logs it. I also build with coding agents, mostly Claude Code.', { shy: true }),
  yes('llm', 'llm|large language models?|language models?|generative ai|gen ai', 'Yes. Space Learn and UpWise use models hosted on Groq, and Jignasa runs a local Qwen3 model through Ollama.', { shy: true }),
  yes('prompts', 'prompt engineering|prompting|prompts?', 'Yes. The one that taught me most was in Jignasa: asking a small model to “be careful” with citations did little, and telling it to match the exact number did a lot.'),
  yes('embeddings', 'embeddings?|vector search|vector databases?|vector db|semantic search|sentence transformers?|bge', 'Yes. Jignasa uses BGE embeddings with FAISS, and Space Learn uses pgvector. This box runs on a small table of them too.'),
  yes('faiss', 'faiss', 'Yes, in Jignasa. It uses exact search, because with about 2,000 passages an approximate index would only lose accuracy.', { as: 'FAISS' }),
  yes('pgvector', 'pgvector', 'Yes, in Space Learn, inside Postgres. The search itself is Nandhitha’s part.'),
  yes('ollama', 'ollama|local models?|local llms?|qwen|llama|llama ?cpp', 'Yes. Jignasa runs a local Qwen3 model through Ollama, so nothing leaves the machine.'),
  yes('groq', 'groq', 'Yes. Space Learn and UpWise both get their language models from Groq.'),
  yes('ragas', 'ragas|llm evaluation|evals?|evaluation', 'Yes. I scored Jignasa with RAGAS and with my own retrieval tests. Space Learn’s evaluation suite is Nandhitha’s work.', { shy: true }),
  yes('langchain', 'langchain', 'Only in one place: the script that scores Jignasa, because RAGAS needs it. The agent itself is plain Python on purpose, so I could see every decision it makes.', { chip: 'Do you use LangChain?' }),
  yes('mcp', 'mcp|model context protocol', 'With Claude Code, yes. I left it out of Jignasa on purpose: running tools from servers you didn’t write needs a sandbox and an approval step.', { chip: 'Why no MCP in Jignasa?' }),
  yes('codex', 'codex|openai codex|codex cli', 'My daily tool is Claude Code. Codex works in much the same way, with AGENTS.md, skills and MCP servers, so moving to it wouldn’t take me long. I haven’t built anything on this site with it.', { chip: 'Do you use Codex?' }),
  yes('claudecode', 'claude ?code|claude|coding agents?', 'Yes, every day. I give Claude Code the rules and the tests, then check what comes back.', { shy: true }),
  yes('openai', 'openai(?: api)?|gpt api|anthropic api|claude api|gemini api|gemini', 'In Jignasa you can plug in your own OpenAI, Anthropic or Gemini key instead of the local model. My other projects use Groq.', { shy: true }),
  yes('huggingface', 'huggingface', 'Yes, for open models. The BGE embeddings in Jignasa and Space Learn come from there.'),
  yes('fastapi', 'fastapi', 'Yes. The APIs behind Space Learn and Jignasa are both FastAPI.'),
  yes('django', 'django', 'Yes, in three older college projects: a route finder for Hyderabad, a recipe site and a handwritten digit reader. My newer APIs are FastAPI.'),
  yes('api', 'api|rest api|restful api|apis|backend|backend development|back end', 'Yes. I’ve built the APIs behind Space Learn and Jignasa in FastAPI.', { shy: true }),
  yes('react', 'react', 'Yes. Space Learn, UpWise and Jignasa all have React front ends.'),
  yes('frontend', 'frontend|front end|frontend development|web development|web dev|html|css|html and css|ui|ux|ui design|ux design|web design|design', 'Yes. I did the interface and motion for Space Learn, the whole of UpWise and Jignasa, and this site.', { shy: true }),
  yes('tailwind', 'tailwind|tailwind ?css', 'Yes, in Space Learn. UpWise and this site use plain CSS.'),
  yes('threejs', 'threejs|webgl|3d graphics|3d|glsl|shaders?', 'Yes. The wall behind this page is three.js with my own shaders in GLSL.', { as: 'three.js', shy: true }),
  yes('gsap', 'gsap|framer motion|motion|animations?', 'Yes. Space Learn and Jignasa animate with GSAP, and UpWise with Motion.', { shy: true }),
  yes('vite', 'vite|webpack|bundlers?', 'Yes, Vite builds every front end I’ve made, this one included.'),
  yes('nodejs', 'nodejs|node', 'For building and testing the front ends. My servers are Python.', { as: 'Node.js' }),
  yes('postgres', 'postgres', 'Yes. Space Learn and UpWise keep their data in Postgres, through Supabase.'),
  yes('sql', 'sql|databases?|relational databases?|dbms', 'Yes. Postgres in Space Learn and UpWise, and SQLite in Jignasa.', { as: 'SQL' }),
  yes('sqlite', 'sqlite', 'Yes, Jignasa keeps its conversations and its audit log in SQLite.', { as: 'SQLite' }),
  yes('supabase', 'supabase', 'Yes, in Space Learn and UpWise.'),
  yes('docker', 'docker|containers?|containerization', 'Yes. Jignasa ships with a Dockerfile and a compose file.'),
  yes('ci', 'ci ?cd|github ?actions|ci|continuous integration|devops', 'Yes, with GitHub Actions. It builds the releases for UpWise and Jignasa, and it deploys this site.', { as: 'CI/CD' }),
  yes('git', 'git|version control', 'Yes. Everything on this site is in Git, and most of it is public on GitHub.', { as: 'Git' }),
  yes('vercel', 'vercel|render|deployment|deploying|hosting', 'Yes. Space Learn runs on Vercel and Render, and I did the deployment.', { shy: true }),
  yes('azure', 'azure|microsoft azure|azure ai', 'I hold two Azure certifications: AI Apps and Agents Developer Associate, and AI Fundamentals. None of the projects here run on it.', { chip: 'Do you know Azure?' }),
  yes('aws', 'aws|amazon web services|aws cloud', 'I’m an AWS Certified Cloud Practitioner. None of the projects here run on it.', { as: 'AWS' }),
  yes('cloud', 'cloud|cloud computing|cloud platforms?', 'I hold two Azure certifications and AWS Cloud Practitioner. What I’ve deployed myself runs on Vercel, Render, Supabase and GitHub Pages.', { shy: true }),
  yes('csharp', 'c#|dotnet|winforms|wpf', 'Not well enough to write it by hand. Legion Vitals reads its sensors and draws its dashboard in C#, and Claude Code wrote that code. I decided what it should do and tested it.', { as: 'C#' }),
  yes('rust', 'rust|ratatui', 'No, I can’t write Rust by hand. The terminal app for Legion Vitals and the layer under UpWise are in Rust, and Claude Code wrote them. I decided what they should do and tested them.'),
  yes('tauri', 'tauri|electron|desktop apps?', 'Yes. UpWise is built with Tauri, one codebase for Windows and Android.'),
  yes('kotlin', 'kotlin', 'Yes, for the Android parts of UpWise and for Sky Rush.'),
  yes('android', 'android|mobile apps?|mobile development|mobile app development|app development', 'Yes. UpWise runs on Android, and both of my games are for it.'),
  yes('reactnative', 'react native|expo', 'Yes. The first version of Space Learn, from 2025, was a React Native app that two of us built. The one that’s live now is a web app.', { as: 'React Native' }),
  yes('godot', 'godot|gdscript|game engines?', 'Yes. I’m making Grave Dash in it.'),
  yes('testing', 'pytest|vitest|unit tests?|unit testing|testing|automated testing|tdd', 'Yes. Space Learn has 2,826 passing tests across the app and the API, in pytest and Vitest.', { shy: true }),
  yes('numpy', 'numpy', 'Yes, in Jignasa and Space Learn, around the embeddings.', { as: 'NumPy' }),
  yes('pandas', 'pandas', 'A little, in the script that scores Jignasa.', { as: 'pandas' }),
  yes('datascience', 'data science|data analysis|data analytics|data', 'It’s in the name of my degree, AI and Data Science. On this site it shows most in how I test things: search quality, scheduler results and frame times.', { shy: true }),
  yes('docling', 'docling|pdf parsing|ocr|document parsing', 'Yes. Jignasa reads PDFs with Docling, one process for each file so a crash can’t spoil the rest.'),
  yes('security', 'security|cybersecurity|cyber security|authentication|auth|prompt injection', 'Some. I did a security pass on Jignasa, with limits on input, a check for prompt injection and a log of what was blocked. I’m not a security specialist.', { shy: true }),
];

/** Not used in anything on this site. The first item in each group is what comes closest. */
const NOT: [near: string, names: string][] = [
  ['Docker, in Jignasa', 'Kubernetes=kubernetes|Terraform=terraform|Ansible=ansible|Jenkins=jenkins|Helm=helm|OpenShift=openshift'],
  ['GitHub Actions and Docker', 'MLflow=mlflow|Weights & Biases=wandb|weights and biases|Kubeflow=kubeflow|MLOps=mlops|Airflow=airflow|DVC=dvc|Grafana=grafana|Prometheus=prometheus'],
  ['my two Azure certifications and AWS Cloud Practitioner', 'Google Cloud=gcp|google cloud|SageMaker=sagemaker|Bedrock=bedrock|Vertex AI=vertex ai|vertex|AWS Lambda=lambda|aws lambda|EC2=ec2|S3=s3|Azure ML=azure ml|azure machine learning|Oracle Cloud=oracle cloud|Cloudflare Workers=cloudflare workers'],
  ['the agent loop I wrote by hand in Jignasa', 'LangGraph=langgraph|LlamaIndex=llamaindex|CrewAI=crewai|crew ai|AutoGen=autogen|Haystack=haystack|DSPy=dspy|Semantic Kernel=semantic kernel|n8n=n8n|Zapier=zapier|LangSmith=langsmith|Langfuse=langfuse'],
  ['Ollama, for running models on my own machine', 'vLLM=vllm|TensorRT=tensorrt|ONNX Runtime=onnx|LM Studio=lm studio|TGI=text generation inference'],
  ['FAISS and pgvector', 'Pinecone=pinecone|Weaviate=weaviate|Chroma=chroma|chromadb|Qdrant=qdrant|Milvus=milvus|Elasticsearch=elasticsearch|elastic search|Neo4j=neo4j|graph rag=graphrag|graph rag'],
  ['training a segmentation model in PyTorch at IIIT-H', 'JAX=jax|scikit-learn=sklearn|XGBoost=xgboost|fine-tuning=fine ?tuning|fine ?tune|fine ?tuned|LoRA=lora|qlora|RLHF=rlhf|quantization=quantization|quantisation|Diffusion models=diffusion models?|stable diffusion|GANs=gans?'],
  ['Postgres and SQLite', 'MongoDB=mongodb|MySQL=mysql|Redis=redis|Cassandra=cassandra|DynamoDB=dynamodb|Firebase=firebase|Oracle=oracle|NoSQL=nosql|SQL Server=sql server|mssql'],
  ['Python and TypeScript', 'Java=java|C++=c\\+\\+|C=c|Go=golang|go language|Ruby=ruby|PHP=php|Swift=swift|Scala=scala|R=r|MATLAB=matlab|Julia=julia|Dart=dart|Perl=perl|Haskell=haskell|Elixir=elixir|Lua=lua|Assembly=assembly|COBOL=cobol|Solidity=solidity|Zig=zig|Fortran=fortran'],
  ['React', 'Angular=angular|Vue=vue|Svelte=svelte|Next.js=nextjs|jQuery=jquery|Redux=redux|Bootstrap=bootstrap|Astro=astro|Remix=remix|Material UI=material ui|Gatsby=gatsby'],
  ['FastAPI', 'Flask=flask|Spring Boot=spring boot|spring|Express=express|Laravel=laravel|Rails=rails|ruby on rails|GraphQL=graphql|gRPC=grpc|Kafka=kafka|RabbitMQ=rabbitmq|NestJS=nestjs|microservices=microservices?'],
  ['NumPy and Postgres', 'Spark=spark|pyspark|Hadoop=hadoop|Snowflake=snowflake|Databricks=databricks|Tableau=tableau|Power BI=powerbi|Excel=excel|dbt=dbt|BigQuery=bigquery|Matplotlib=matplotlib|data engineering=data engineering'],
  ['Android, with Kotlin and Tauri', 'Flutter=flutter|SwiftUI=swiftui|iOS=ios|iphone apps?|Xamarin=xamarin|Jetpack Compose=jetpack compose'],
  ['Godot', 'Unity=unity|Unreal=unreal|unreal engine|Blender=blender|GameMaker=gamemaker|Roblox=roblox'],
  ['the interfaces I built for Space Learn and UpWise', 'Figma=figma|Photoshop=photoshop|Adobe XD=adobe xd|Canva=canva|Illustrator=illustrator|WordPress=wordpress|Shopify=shopify|Webflow=webflow|SEO=seo|Premiere Pro=premiere pro|video editing=video editing'],
  ['the agents and small programs on this site', 'blockchain=blockchain|web3|smart contracts?|Arduino=arduino|Raspberry Pi=raspberry pi|robotics=robotics|ros|embedded systems=embedded systems?|embedded|IoT=iot|speech recognition=speech recognition|text to speech|voice ai|SAP=sap|Salesforce=salesforce|Jira=jira|quantum computing=qiskit|Selenium=selenium|Cypress=cypress'],
];

const LACK: Skill[] = NOT.flatMap(([near, list]) => {
  const out: Skill[] = [];
  for (const part of list.split('|')) {
    const [as, name] = part.includes('=') ? part.split('=') : ['', part];
    if (!as) { out[out.length - 1].names += `|${name}`; continue; }
    const Name = as[0].toUpperCase() + as.slice(1);
    out.push({
      id: name.replace(/[^a-z0-9]/g, '') || 'cplusplus', names: name, as, yes: false, shy: /^(c|r|go language|swift|excel|unity|embedded|spring|express|lambda|vertex|assembly|robotics|dart|lua|ros|astro|remix|helm|chroma)$/.test(name),
      say: `${Name} isn’t in anything on this site, so I won’t claim it. The closest thing here is ${near}. If it matters for the role, ask me by email.`,
    });
  }
  return out;
});
for (const s of LACK) if (s.id === 'kubernetes') s.chip = 'Do you know Kubernetes?';

export const SKILLS: Skill[] = [...HAVE, ...LACK];

/** Games people name when they ask what he plays. */
export const PLAYED = /\b(god of war|silksong|hollow knight silksong|black myth(?: wukong)?|wukong|phantom blade(?: zero)?|uncharted(?: 4)?|ghost of (?:tsushima|yotei)|the last of us(?: (?:2|part 2|part ii))?|last of us|tlou|resident evil(?: requiem)?)\b/;
export const UNPLAYED = /\b(elden ring|dark souls|sekiro|bloodborne|gta(?: (?:5|6|v|vi))?|grand theft auto|minecraft|valorant|counter ?strike|cs ?go|cs ?2|fortnite|pubg|bgmi|free fire|call of duty|cod|cyberpunk(?: 2077)?|(?:the )?witcher(?: 3)?|red dead(?: redemption)?(?: 2)?|rdr ?2|hades(?: 2)?|(?:ea )?fifa|fc ?2\d|league of legends|dota(?: 2)?|roblox|clash of clans|clash royale|genshin(?: impact)?|spider ?man|assassins creed|zelda|mario|pokemon|among us|stardew valley|baldurs gate(?: 3)?|expedition 33|astro bot|death stranding(?: 2)?|horizon|doom|halo|overwatch|apex(?: legends)?|rocket league|terraria|celeste|cuphead|chess)\b/;
