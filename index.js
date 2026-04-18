import { tool } from '@langchain/core/tools';
import z, { object } from 'zod';
import { ChatOpenAI } from '@langchain/openai'

import { MessagesAnnotation, StateGraph } from '@langchain/langgraph';

const llm = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    modelName: 'gpt-4o',
});

const multiply = tool(async((a, b) => {
    return a * b;
}),{
    name: 'multiply',
    description: 'Multiplies two numbers',
    schema: z.object({
        a: z.number().describe('first number'),
        b: z.number().describe('second number'),
    })  
}
);

const divide = tool(async(a, b) => {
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

const add = tool(async(a, b) => {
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
const toolsByName = object.fromEntries(tools.map((tool) => [tool.name, tool]));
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
    meassages: [result],
   }
}

