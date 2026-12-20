const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
if(!process.argv[2])throw Error("Podaj ścieżkę do prywatnego klucza M04.2");
const key=Buffer.from(fs.readFileSync(process.argv[2],"utf8").trim(),"hex");
const bin=fs.readFileSync(path.join(__dirname,"M04.2.enc"));
const d=crypto.createDecipheriv("aes-256-gcm",key,bin.subarray(0,12));
d.setAuthTag(bin.subarray(12,28));
const data=JSON.parse(Buffer.concat([d.update(bin.subarray(28)),d.final()]));
const folder=path.join(__dirname,"server-data");
for(const name of Object.keys(data)){
 if(!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(name))throw Error("Nieprawidłowa nazwa");
 const file=path.join(folder,name);
 if(fs.existsSync(file)&&!fs.readFileSync(file).equals(Buffer.from(data[name],"base64")))throw Error("Konflikt pliku "+name+" – użyj osobnej kopii repozytorium");
}
fs.mkdirSync(folder,{recursive:true,mode:0o700});
for(const [name,value] of Object.entries(data)){
 const file=path.join(folder,name);
 if(!fs.existsSync(file))fs.writeFileSync(file,Buffer.from(value,"base64"),{flag:"wx",mode:0o600});
}
console.log("Odtworzono prywatne pliki M04.2:",Object.keys(data).length);
