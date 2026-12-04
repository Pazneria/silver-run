// Upper-body layer on Player B; the existing grounded gait owns the legs.
export function playerCombatPose(T,model){
  const bones=new Map(),normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  model.object.traverse(n=>{if(n.isBone)for(const s of [n.name,n.userData.name])if(typeof s==='string')bones.set(normalize(s),n);});
  const find=(name,side)=>bones.get(normalize(name+side));
  const arms=['R','L'].map(side=>['Upper arm','Forearm','Hand'].map(name=>find(name,side)));
  if(arms.some(arm=>arm.some(b=>!b)))return ()=>{};
  const d=new T.Vector3(),src=new T.Vector3(),q=new T.Quaternion(),rootQ=new T.Quaternion(),parentQ=new T.Quaternion(),prev=new T.Quaternion();
  function aim(node,child,x,y,z,weight){
    prev.copy(node.quaternion);
    src.copy(child.position).normalize().applyQuaternion(prev);
    node.parent.getWorldQuaternion(parentQ).invert();
    d.set(x,y,z).normalize().applyQuaternion(rootQ).applyQuaternion(parentQ);
    node.quaternion.premultiply(q.setFromUnitVectors(src,d)).normalize();
    node.quaternion.copy(prev.slerp(node.quaternion,weight));
    node.updateMatrix();
  }
  return ({guard=false,wind=0,impact=0,weight=0}={})=>{
    if(weight<.001)return;
    model.root.getWorldQuaternion(rootQ);
    for(const [index,[upper,fore,hand]] of arms.entries()){
      const throwing=index===0,side=throwing?-1:1,reach=throwing?impact:0;
      aim(upper,fore,side*(.40-.24*reach),-.88+.69*reach,-.45-.75*reach+(throwing?.35*wind:0),weight);
      aim(fore,hand,side*(.07-.15*reach),.68-.65*reach,-.60-.60*reach,weight*(guard?1:.90));
    }
  };
}
