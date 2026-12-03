import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text, Strong, Stack, Inline, Lozenge, Link, Button, Spinner, SectionMessage, Heading, Box,
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

// Lozenge colour per risk level.
const appearance = { HIGH: 'removed', MEDIUM: 'inprogress', LOW: 'success' };

const App = () => {
  const [d, setD] = useState(null);
  const [key, setKey] = useState(null);
  const [posted, setPosted] = useState(false);
  const [busy, setBusy] = useState(false);
  const showSample = () => invoke('sample').then(setD);

  useEffect(() => {
    view.getContext().then((ctx) => {
      const k = ctx.extension.issue.key;
      setKey(k);
      invoke('assess', { issueKey: k }).then(setD);
    });
  }, []);

  const post = async () => {
    setBusy(true);
    await invoke('postComment', { issueKey: key });
    setPosted(true);
    setBusy(false);
  };

  if (!d) return <Spinner label="Walking the graph" />;
  if (!d.ok) return <SectionMessage appearance="warning" title="Could not assess"><Text>{d.error}</Text></SectionMessage>;

  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Heading size="small">Blast radius</Heading>
        <Lozenge appearance={appearance[d.level]} isBold>{d.level} {d.score}/100</Lozenge>
      </Inline>
      {!d.complete && (
        <SectionMessage appearance="warning" title="Incomplete">
          <Text>{d.note}</Text>
        </SectionMessage>
      )}
      {d.sample && (
        <SectionMessage appearance="information" title="Sample dossier">
          <Text>This is example data showing what a HIGH result looks like. It is not read from your site.</Text>
        </SectionMessage>
      )}
      {d.findings.length === 0 && (
        <Stack space="space.100">
          <Text>No linked issues, past incidents or decisions found for this change.</Text>
          <Button onClick={showSample}>See a sample dossier</Button>
        </Stack>
      )}
      {d.findings.map((x, i) => (
        <Box key={i}>
          <Inline space="space.075" alignBlock="center">
            <Lozenge>{x.kind}</Lozenge>
            <Link href={x.url} openNewTab>{x.title}</Link>
          </Inline>
          {x.detail ? <Text>{x.detail}</Text> : null}
        </Box>
      ))}
      {d.owners.length > 0 && (
        <Box>
          <Text><Strong>Likely owners</Strong></Text>
          {d.owners.map((o) => (
            <Inline key={o.name} space="space.075">
              <Text>{o.name}, from</Text>
              {o.evidence.map((e) => <Link key={e.key} href={e.url} openNewTab>{e.key}</Link>)}
            </Inline>
          ))}
        </Box>
      )}
      {d.gaps.map((g, i) => <Text key={i}>Gap: {g}</Text>)}
      <Inline space="space.100">
        <Button appearance="primary" isDisabled={posted || busy || d.sample} onClick={post}>
          {posted ? 'Posted to issue' : 'Post dossier to issue'}
        </Button>
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
