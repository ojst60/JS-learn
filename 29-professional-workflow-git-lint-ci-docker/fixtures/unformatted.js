// Deliberately unformatted. `node index.js` runs Prettier on it and prints the result.
export   const  total = (items)=>{
    return items.reduce((sum,item)=>{return sum+item.price*item.qty},0)
}
const config = {retries:3,'timeout':1000,
  verbose:true}
export {config}
