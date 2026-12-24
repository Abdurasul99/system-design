/** What the interviewer answers to a question about a coding problem. `facts` are places in the list of what is worth asking. */
export interface Clarified { about: 'task' | 'solution' | 'other'; facts: number[]; answer: string }
