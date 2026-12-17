// Common collocations & sentence building templates

export const WORD_COLLOCATIONS: Record<string, string[]> = {
  resilient: ['resilient infrastructure', 'resilient economy', 'resilient team', 'remain resilient', 'prove resilient'],
  gather: ['gather actionable insights', 'gather feedback', 'gather requirements', 'gather data', 'gather intelligence'],
  aggregate: ['aggregate monthly data', 'aggregate function', 'aggregate revenue', 'aggregate metrics'],
  pipeline: ['automated data pipeline', 'CI/CD pipeline', 'sales pipeline', 'data ingestion pipeline'],
  outlier: ['detect statistical outliers', 'remove outlier values', 'outlier detection', 'extreme outlier'],
  variance: ['budget variance', 'explain the variance', 'reduce variance', 'variance analysis'],
  correlation: ['positive correlation', 'correlation matrix', 'strong correlation', 'spurious correlation'],
  imputation: ['missing data imputation', 'mean imputation', 'imputation algorithm', 'iterative imputation'],
  benchmark: ['industry benchmark', 'benchmark performance', 'set a benchmark', 'benchmark query latency'],
  drilldown: ['drilldown analysis', 'drilldown capability', 'drilldown into details', 'interactive drilldown'],
  anomaly: ['anomaly detection', 'security anomaly', 'unusual anomaly', 'flag an anomaly'],
  retention: ['customer retention rate', 'boost retention', 'user retention cohort', 'retention strategy'],
  churn: ['reduce churn rate', 'customer churn prediction', 'churn analysis', 'subscriber churn'],
  optimize: ['optimize query execution', 'optimize performance', 'optimize resources', 'optimize workflow'],
  deploy: ['deploy to production', 'deploy machine learning model', 'deploy smoothly', 'automated deployment'],
  refactor: ['refactor legacy code', 'refactor SQL queries', 'refactor components', 'clean refactor'],
  scalable: ['scalable cloud architecture', 'scalable solution', 'highly scalable database', 'scalable pipeline'],
  feasible: ['financially feasible', 'technically feasible', 'feasible project proposal', 'feasible alternative'],
  comprehensive: ['comprehensive data report', 'comprehensive overview', 'comprehensive analysis', 'comprehensive plan'],
  implement: ['implement best practices', 'implement new policy', 'implement algorithm', 'successfully implement'],
  crucial: ['crucial metric', 'play a crucial role', 'crucial decision', 'crucial milestone'],
  leverage: ['leverage modern technology', 'leverage data assets', 'leverage AI models', 'strategic leverage'],
  discrepancy: ['reconcile discrepancy', 'slight discrepancy', 'audit discrepancy', 'unexplained discrepancy'],
  insight: ['gain valuable insight', 'actionable insight', 'deep analytical insight', 'key customer insight'],
  streamline: ['streamline operations', 'streamline reporting process', 'streamline workflow', 'streamline communication'],
  hypothesis: ['test the hypothesis', 'confirm the hypothesis', 'reject null hypothesis', 'formulate hypothesis'],
  paradigm: ['paradigm shift', 'new technological paradigm', 'shift the paradigm', 'modern paradigm'],
  sustainable: ['sustainable business model', 'sustainable growth', 'sustainable competitive advantage'],
  granularity: ['high granularity data', 'adjust granularity', 'transactional granularity', 'date granularity'],
  cardinality: ['high cardinality column', 'cardinality estimation', 'low cardinality dimension'],
  latency: ['ultra-low latency', 'network latency', 'reduce query latency', 'acceptable latency threshold'],
  denormalize: ['denormalize schema', 'denormalize tables', 'denormalize for reporting'],
  partition: ['partition key', 'range partition', 'partition pruning', 'table partition'],
  telemetry: ['collect telemetry data', 'real-time telemetry', 'device telemetry', 'telemetry stream'],
  cohort: ['cohort analysis', 'cohort retention', 'customer cohort', 'behavioral cohort'],
  stakeholder: ['key stakeholders', 'stakeholder alignment', 'stakeholder expectations', 'engage stakeholders'],
  contingency: ['contingency plan', 'contingency measure', 'contingency budget', 'unforeseen contingency'],
  deliverable: ['key project deliverable', 'final deliverable', 'agreed deliverable', 'milestone deliverable'],
  compliance: ['ensure regulatory compliance', 'compliance audit', 'strict compliance', 'compliance standards'],
  procurement: ['procurement process', 'procurement department', 'procurement strategy', 'vendor procurement'],
};

export const SENTENCE_STARTERS = [
  'In modern data engineering,',
  'From an analytical perspective,',
  'To optimize our operational workflow,',
  'During our executive sprint review,',
  'The primary bottleneck occurred when',
  'By adopting automated cloud solutions,',
  'Recent quarterly findings demonstrate that',
  'In order to maintain competitive advantage,',
  'A detailed retrospective showed that',
];

export function getCollocationsForWord(word: string): string[] {
  const clean = word.toLowerCase().trim();
  if (WORD_COLLOCATIONS[clean]) {
    return WORD_COLLOCATIONS[clean];
  }
  // Generic fallbacks
  return [
    `effective ${clean}`,
    `modern ${clean}`,
    `apply ${clean}`,
    `strategic ${clean}`,
  ];
}
