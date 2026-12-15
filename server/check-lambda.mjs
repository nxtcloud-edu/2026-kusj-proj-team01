import {createScorer} from './lambda-client.mjs';
const score=createScorer(process.env);
console.log(await score({year:4,caught:false,baseScore:12000,gpa:3.85,spec:78}));
