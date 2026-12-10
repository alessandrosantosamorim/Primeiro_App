import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from './AuthContext';
import { C } from './theme';
import { Screen, Card } from './UI';
import { addAssessment, readAssessments } from './assessmentData';
import { SKINFOLDS, PERIMETERS, calculateAssessment } from './calculosAvaliacao';

const empty = () => ({
  weight: '', height: '', age: '', sex: '',
  ...Object.fromEntries([...SKINFOLDS, ...PERIMETERS].map(([key]) => [key, ''])),
});
const parse = value => Number(String(value || '').replace(',', '.')) || 0;
const Field = ({ label, value, onChangeText, suffix }) => (
  <View style={{ width: '48%', marginBottom: 12 }}>
    <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>{label}{suffix ? ' (' + suffix + ')' : ''}</Text>
    <TextInput value={value} onChangeText={onChangeText} keyboardType="decimal-pad"
      placeholder="0,0" placeholderTextColor={C.muted}
      style={{ backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 12, height: 48, color: C.white }} />
  </View>
);
const Section = ({ title, children }) => <Card style={{ marginBottom: 14 }}>
  <Text style={{ color: C.yellow, fontSize: 15, fontWeight: '900', marginBottom: 14 }}>{title}</Text>
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>{children}</View>
</Card>;
const dateLabel = value => {
  if (!value) return 'Data não disponível';
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data não disponível' : date.toLocaleDateString('pt-BR');
};
const safe = value => String(value ?? '—').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export default function AvaliacaoFisicaScreen() {
  const { user } = useAuth();
  const [values, setValues] = useState(empty);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const result = useMemo(() => calculateAssessment(Object.fromEntries(Object.entries(values).map(([k,v]) => [k, parse(v)]))), [values]);

  const load = useCallback(async () => {
    if (!user?.uid) { setLoading(false); return; }
    try { setHistory(await readAssessments(user.uid)); }
    catch (e) { Alert.alert('Erro', 'Não foi possível carregar suas avaliações.'); }
    finally { setLoading(false); }
  }, [user?.uid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const change = (key, value) => setValues(old => ({ ...old, [key]: value }));
  const save = async () => {
    if (!values.weight || !values.height || !values.age || !values.sex) {
      Alert.alert('Dados incompletos', 'Informe peso, altura, idade e sexo.');
      return;
    }
    if (parse(values.weight) <= 0 || parse(values.height) <= 0 || parse(values.age) <= 0) {
      Alert.alert('Valores inválidos', 'Peso, altura e idade precisam ser maiores que zero.');
      return;
    }
    const missing = SKINFOLDS.filter(([key]) => !values[key] || parse(values[key]) <= 0);
    if (missing.length) {
      Alert.alert('Dobras incompletas', 'Preencha as nove dobras cutâneas com valores maiores que zero.');
      return;
    }
    setBusy(true);
    try {
      await addAssessment(user.uid, {
        weight: parse(values.weight), height: parse(values.height), age: parse(values.age), sex: values.sex,
        skinfolds: Object.fromEntries(SKINFOLDS.map(([key]) => [key, parse(values[key])])),
        perimeters: Object.fromEntries(PERIMETERS.map(([key]) => [key, values[key] ? parse(values[key]) : null])),
        sumFolds: result.sumFolds, bmi: result.bmi,
        evaluatedAt: new Date().toISOString(),
      });
      setValues(empty());
      await load();
      Alert.alert('Avaliação salva', 'Sua avaliação foi registrada na sua conta.');
    } catch (e) { Alert.alert('Erro', e.message || 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };

  const generatePDF = async item => {
    try {
      const Print = require('expo-print');
      const Sharing = require('expo-sharing');
      const foldRows = SKINFOLDS.map(([key,label]) => '<tr><td>'+safe(label)+'</td><td>'+safe(item.skinfolds?.[key])+' mm</td></tr>').join('');
      const perimeterRows = PERIMETERS.map(([key,label]) => '<tr><td>'+safe(label)+'</td><td>'+safe(item.perimeters?.[key])+' cm</td></tr>').join('');
      const html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial;padding:28px;color:#202329}h1{color:#202329}h2{background:#202329;color:#ffe21a;padding:10px;font-size:16px}table{width:100%;border-collapse:collapse;margin-bottom:18px}td{border:1px solid #bbb;padding:8px;text-align:left}.metric{display:inline-block;padding:10px;background:#eee;margin:5px}</style></head><body><h1>FITPRO — Avaliação física</h1><p>Aluno: '+safe(user?.displayName || user?.email || 'Usuário')+'</p><p>Data: '+safe(dateLabel(item.evaluatedAt))+'</p><h2>Dados gerais</h2><p>Peso: '+safe(item.weight)+' kg | Altura: '+safe(item.height)+' cm | Idade: '+safe(item.age)+' | Sexo: '+safe(item.sex)+'</p><p>IMC: '+(item.bmi ? Number(item.bmi).toFixed(1) : '—')+' | Soma das 9 dobras: '+safe(item.sumFolds)+' mm</p><h2>Dobras cutâneas (mm)</h2><table>'+foldRows+'</table><h2>Perímetros corporais (cm)</h2><table>'+perimeterRows+'</table><p style="font-size:11px;color:#666">Relatório de medidas informadas pelo usuário. O IMC é um indicador geral e não representa, isoladamente, percentual de gordura corporal. Não foi estimado percentual de gordura, pois não foi aplicada uma equação validada para este conjunto específico de nove dobras.</p></body></html>';
      const file = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: 'Compartilhar avaliação FitPro' });
      else Alert.alert('PDF criado', file.uri);
    } catch (e) {
      Alert.alert('Recurso de PDF', 'Para ativar a exportação, execute no terminal: npx expo install expo-print expo-sharing');
    }
  };

  const latest = history[0];
  const previous = history[1];
  const weightDelta = latest && previous ? Number(latest.weight) - Number(previous.weight) : null;
  const foldDelta = latest && previous ? Number(latest.sumFolds) - Number(previous.sumFolds) : null;
  const comparisonRows = latest && previous ? [
    { label: 'Peso', a: previous.weight, b: latest.weight, unit: 'kg' },
    { label: 'IMC', a: previous.bmi, b: latest.bmi, unit: '' },
    { label: 'Soma das dobras', a: previous.sumFolds, b: latest.sumFolds, unit: 'mm' },
  ] : [];

  return <Screen>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 35 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 12 }}>
        <Text style={{ color: C.white, fontSize: 26, fontWeight: '900' }}>Minha avaliação</Text>
      </View>
      <Text style={{ color: C.muted, marginBottom: 18, lineHeight: 20 }}>Registre suas medidas e acompanhe as mudanças ao longo do tempo.</Text>
      <Section title="DADOS PESSOAIS">
        <Field label="Peso" suffix="kg" value={values.weight} onChangeText={v=>change('weight',v)} />
        <Field label="Altura" suffix="cm" value={values.height} onChangeText={v=>change('height',v)} />
        <Field label="Idade" suffix="anos" value={values.age} onChangeText={v=>change('age',v)} />
        <View style={{ width: '48%', marginBottom: 12 }}>
          <Text style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}>Sexo</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['Masculino','Feminino'].map(s=><TouchableOpacity key={s} onPress={()=>change('sex',s)} style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: values.sex===s ? C.yellow : C.surface2 }}>
              <Text style={{ color: values.sex===s ? C.bg : C.white, textAlign: 'center', fontSize: 11, fontWeight: '800' }}>{s==='Masculino'?'Masc.':'Fem.'}</Text>
            </TouchableOpacity>)}
          </View>
        </View>
      </Section>
      <Section title="DOBRAS CUTÂNEAS (mm) — 9 MEDIDAS">
        {SKINFOLDS.map(([key,label])=><Field key={key} label={label} suffix="mm" value={values[key]} onChangeText={v=>change(key,v)} />)}
        <View style={{ width: '100%', borderTopWidth: 1, borderColor: C.line, paddingTop: 12, marginTop: 4 }}>
          <Text style={{ color: C.white, fontWeight: '800' }}>Soma das nove dobras: <Text style={{ color: C.yellow }}>{result.sumFolds.toFixed(1)} mm</Text></Text>
        </View>
      </Section>
      <Section title="PERÍMETROS CORPORAIS (cm)">
        {PERIMETERS.map(([key,label])=><Field key={key} label={label} suffix="cm" value={values[key]} onChangeText={v=>change(key,v)} />)}
      </Section>
      <Card style={{ marginBottom: 14 }}>
        <Text style={{ color: C.yellow, fontWeight: '900', marginBottom: 8 }}>RESULTADOS DA AVALIAÇÃO</Text>
        <Text style={{ color: C.white, fontSize: 18, fontWeight: '900' }}>IMC: {result.bmi ? result.bmi.toFixed(1) : '—'}</Text>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 7, lineHeight: 18 }}>A soma das nove dobras e o IMC ficam disponíveis para acompanhamento. Não mostramos percentual de gordura sem uma equação validada para este protocolo específico.</Text>
      </Card>
      <TouchableOpacity onPress={save} disabled={busy} style={{ backgroundColor: C.yellow, padding: 17, borderRadius: 14, alignItems: 'center', marginBottom: 25, opacity: busy ? .6 : 1 }}>
        {busy ? <ActivityIndicator color={C.bg}/> : <Text style={{ color: C.bg, fontWeight: '900' }}>SALVAR AVALIAÇÃO</Text>}
      </TouchableOpacity>

      <Text style={{ color: C.white, fontSize: 20, fontWeight: '900', marginBottom: 12 }}>Comparação da evolução</Text>
      {comparisonRows.length ? <Card style={{ marginBottom: 16 }}>
        <Text style={{ color: C.muted, fontSize: 12, marginBottom: 12 }}>Última avaliação × avaliação anterior</Text>
        {comparisonRows.map(row => {
          const delta = Number(row.b) - Number(row.a);
          return <View key={row.label} style={{ marginBottom: 13 }}>
            <Text style={{ color: C.white, fontWeight: '800' }}>{row.label}</Text>
            <Text style={{ color: C.muted, marginTop: 4 }}>{row.a ?? '—'}{row.unit}  →  {row.b ?? '—'}{row.unit}</Text>
            <Text style={{ color: C.yellow, fontWeight: '800', marginTop: 3 }}>{delta > 0 ? '+' : ''}{Number.isFinite(delta) ? delta.toFixed(1) : '—'}{row.unit}</Text>
          </View>;
        })}
      </Card> : <Text style={{ color: C.muted, marginBottom: 16 }}>Salve pelo menos duas avaliações para comparar sua evolução.</Text>}

      <Text style={{ color: C.white, fontSize: 20, fontWeight: '900', marginBottom: 12 }}>Meu histórico</Text>
      {loading ? <ActivityIndicator color={C.yellow}/> : history.length === 0 ? <Text style={{ color: C.muted, marginBottom: 20 }}>Você ainda não possui avaliações salvas.</Text> : history.map(item=><Card key={item.id} style={{ marginBottom: 10 }}>
        <Text style={{ color: C.white, fontWeight: '800' }}>{dateLabel(item.evaluatedAt)}</Text>
        <Text style={{ color: C.muted, marginTop: 5 }}>Peso: {item.weight} kg  •  IMC: {item.bmi ? Number(item.bmi).toFixed(1) : '—'}  •  Dobras: {item.sumFolds} mm</Text>
        <TouchableOpacity onPress={()=>generatePDF(item)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
          <Ionicons name="document-text-outline" color={C.yellow} size={19}/><Text style={{ color: C.yellow, fontWeight: '800', marginLeft: 7 }}>Gerar PDF</Text>
        </TouchableOpacity>
      </Card>)}
    </ScrollView>
  </Screen>;
}
