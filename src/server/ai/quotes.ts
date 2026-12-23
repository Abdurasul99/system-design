const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim()
/** Whether these words really stand in the text; punctuation and line breaks do not count. An AI has to prove with a quote what it says about a person. */
export const isQuoteOf = (quote: string, text: string) => bare(quote).length > 1 && ` ${bare(text)} `.includes(` ${bare(quote)} `)
