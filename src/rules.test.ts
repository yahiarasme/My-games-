import {describe,it,expect} from 'vitest';import {score,normalize} from './rules';
describe('game rules',()=>{
it('normalizes Arabic digits and alef',()=>expect(normalize('  أَحمد ١٢ ')).toBe('احمد 12'));
it('excludes duplicate aliases and invalid answers',()=>expect({...score({kind:'unique',text:'x',accepted:{أحمد:'a',احمد:'a',عمر:'b'}},[{player:'1',value:'أحمد'},{player:'2',value:'احمد'},{player:'3',value:'عمر'},{player:'4',value:'x'}])}).toEqual({'1':0,'2':0,'3':1,'4':0}));
it('awards all closest ties and rejects empty',()=>expect({...score({kind:'closest',text:'x',target:10,unit:''},[{player:'a',value:'٩'},{player:'b',value:'11'},{player:'c',value:''}])}).toEqual({a:1,b:1,c:0}));
it('awards tied majority choices',()=>expect({...score({kind:'majority',text:'x',options:['a','b']},[{player:'1',value:'a'},{player:'2',value:'b'}])}).toEqual({'1':1,'2':1}));
it('counts first submission only',()=>expect({...score({kind:'majority',text:'x',options:['a','b']},[{player:'1',value:'a'},{player:'1',value:'b'},{player:'2',value:'a'}])}).toEqual({'1':1,'2':1}));
});