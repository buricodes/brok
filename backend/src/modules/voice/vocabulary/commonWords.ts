const COMMON = `
a able about above across actually after afterwards again against ago all almost alone along already also although always am among an and another any anybody anyone anything anyway anywhere are around as ask at away
back be because been before behind being below besides best better between big both bring but by
call came can cannot check clearly come could
day did different do does doing done down during
each early either else enough especially even eventually every everybody everyone everything everywhere exactly except
far few finally find fine first for from full further
gave general generally get give go going good got great
had half happy hard has have having he hello help her here hers herself hey hi high him himself his hope hopefully how however
i if imagine in indeed inside instead into is it its itself
just keep kind know
large last lastly late later least leave less let like likely little long look lot
made mainly make many may maybe me mean meanwhile might mine more moreover most mostly move much must my myself
near nearly need neither never new next no nobody none nor not nothing now nowhere
of off often oh okay old on once one only open or originally other others otherwise our ours out outside over own
part people perhaps place please possibly probably put
quick quickly quite
rather ready really recently right
said same say see seems send several shall she should show similar simply since small so some somebody somehow someone something sometimes somewhere soon sorry start still stop such sure
take tell than thank thanks that the their them themselves then there therefore these they thing things think this those though through thus time to today together tomorrow tonight too took toward towards tried try two
under unfortunately unless until up upon us use used usually
very
wait want was way we well went were what whatever when whenever where wherever whether which while who whoever whole whose why will with within without work would write
yeah yes yesterday yet you your yours yourself
`;

export const commonWords = () => new Set(COMMON.trim().split(/\s+/));
