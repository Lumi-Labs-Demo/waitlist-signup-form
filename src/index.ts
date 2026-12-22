import { Worker } from "@notionhq/workers"
const worker = new Worker()
export default worker
worker.customBlock("waitlist", {
  grants: [{ action: "page.read", resource: "data_source:signups" }, { action: "page.insert", resource: "data_source:signups" }],
  name: "Waitlist", description: "Capture signups and manage your waitlist in Notion.", icon: {type:"emoji",emoji:"📨"},
  path:"./blocks/hello-world", command:"npx vite build", output:"dist", slashCommand:"waitlist", version:1,
  dataSources: {signups:{name:"Waitlist signups",description:"The waitlist and referral records",properties:{
    email:{name:"Email",type:"title"}, code:{name:"Referral code",type:"rich_text"}, referred:{name:"Referred by",type:"rich_text"}, joined:{name:"Joined",type:"created_time"}
  }}}
})
