import { tool } from '@langchain/core/tools';
import z, { object } from 'zod';
import { ChatOpenAI } from '@langchain/openai'
import { config } from 'dotenv';
import { MessagesAnnotation, StateGraph } from '@langchain/langgraph';

config();

const llm = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    modelName: 'gpt-4o',
});

const multiply = tool(async ({ a, b }) =>{
    return a * b
},
{
    name: 'multiply',
    description: 'Multiplies two numbers',
    schema: z.object({
        a: z.number().describe('first number'),
        b: z.number().describe('second number'),
    })  
}
);

const divide = tool(async({ a, b }) => {
    if (b === 0) {
        throw new Error('Cannot divide by zero');
    }  
    return a / b;
}, {
    name: 'divide',
    description: 'Divides two numbers',
    schema: z.object({
        a: z.number().describe('numerator'),
        b: z.number().describe('denominator'),
    })
});

const add = tool(async ({ a, b }) => {
    return a + b;
}, {
    name: 'add',
    description: 'Adds two numbers',
    schema: z.object({
        a: z.number().describe('first number'),
        b: z.number().describe('second number'),
    })
});


const tools = [multiply, divide, add];
const toolsByName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
const llmWithTools = llm.bindTools(tools);



async function llmCall(state){
    const result = await llmWithTools.invoke([
        {
            role: 'system',
            content: 'You are a helpful assistant.'
        },
        ...state.messages,
    ]);

   return {
    messages: [result],
    }
}


async function toolNode(state){
    const results = [];
    const lastMessage = state.messages.at(-1);

    if (lastMessage?.tool_calls?.length){
        for (const toolCall of lastMessage.tool_calls) { 
            const tool = toolsByName[toolCall.name];
            const observation = await tool.invoke(toolCall.args);
            results.push({
                role: 'tool',
                content: JSON.stringify(observation),
                tool_call_id: toolCall.id
            });
        }
    }
    return { messages: results };
}

function shouldContinue(state){
    const messages = state.messages;
    const lastMessage = messages.at(-1);

    if (lastMessage?.tool_calls?.length) {
        return "Action";
    }

    return "__end__";
}

const agentBuilder = new StateGraph(MessagesAnnotation)
.addNode('llmCall', llmCall)
.addNode('tools', toolNode)

.addEdge('__start__', "llmCall")

.addConditionalEdges('llmCall', shouldContinue, {
    "Action": "tools",
    "__end__": "__end__",
})

.addEdge('tools', 'llmCall')

.compile();

const messages = [
    {
        role: 'user',
        content: 'add 3 or 4.'
    }
]
const result = await agentBuilder.invoke({ messages });
console.log(result.messages);