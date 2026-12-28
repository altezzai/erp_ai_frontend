import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bot, CheckCircle2, FileSearch, Send, Sparkles, Wand2 } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { PageHeader } from '@/components/common/PageHeader';
import { useToast } from '@/components/common/ToastNotification';

const SUGGESTED_PROMPTS = [
  'What tasks should I focus on today?',
  'Which projects are at risk?',
  'Which employees are overloaded?',
  'Show this month attendance and leave summary',
  'Which invoices are overdue?',
];

export const AiAssistantPage: React.FC = () => {
  const { toast } = useToast();
  const showToast = (title: string, variant: 'success' | 'error' | 'warning' | 'info' = 'info') => toast({ title, variant });
  const [prompt, setPrompt] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string; sources?: any[] }>>([]);
  const [taskPrompt, setTaskPrompt] = useState('');
  const [taskDraft, setTaskDraft] = useState<any>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [riskReport, setRiskReport] = useState<any>(null);

  const { data: projects = [] } = useQuery({
    queryKey: ['ai-projects'],
    queryFn: async () => {
      const res = unwrap<any>(await api.get('/projects'));
      return Array.isArray(res) ? res : res?.items || [];
    },
  });

  const sendChat = useMutation({
    mutationFn: (text: string) => api.post('/ai/chat', { prompt: text, conversationId }),
    onSuccess: (res, text) => {
      const data = unwrap<any>(res);
      setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: text },
        { role: 'assistant', content: data.message?.content || '', sources: data.message?.sources || [] },
      ]);
      setPrompt('');
    },
    onError: (e: any) => showToast(e?.response?.data?.message || 'AI query failed', 'error'),
  });

  const draftTask = useMutation({
    mutationFn: () => api.post('/ai/task-draft', { prompt: taskPrompt, projectId: selectedProjectId || undefined }),
    onSuccess: (res) => setTaskDraft(unwrap<any>(res)),
  });

  const confirmCreateTask = useMutation({
    mutationFn: () =>
      api.post('/tasks', {
        title: taskDraft.draft.title,
        description: taskDraft.draft.description,
        projectId: selectedProjectId || projects[0]?.id,
        priority: taskDraft.draft.priority,
        dueDate: taskDraft.draft.dueDate,
      }),
    onSuccess: () => {
      setTaskDraft(null);
      setTaskPrompt('');
      showToast('Confirmed draft created as a real ERP task!', 'success');
    },
    onError: (e: any) => showToast(e?.response?.data?.message || 'Select a project first to save the task', 'error'),
  });

  const analyzeRisk = useMutation({
    mutationFn: (projectId: string) => api.post('/ai/project-summary', { projectId }),
    onSuccess: (res) => setRiskReport(unwrap<any>(res)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI ERP Assistant & Intelligence"
        description="Permission-aware conversational ERP insights, project risk analysis, and natural-language task drafting with confirmation."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversational Assistant */}
        <div className="lg:col-span-2 erp-card p-5 flex flex-col min-h-[480px]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#635BDB]" /> Conversational ERP Assistant
            </h3>
            <span className="rounded-full bg-[#F1F0FE] px-2.5 py-0.5 text-[11px] font-medium text-[#635BDB]">
              Permission-Aware · Zero Fabricated Figures
            </span>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendChat.mutate(q)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-[#20243A] hover:border-[#635BDB] hover:text-[#635BDB] transition"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto mb-4 max-h-[320px] pr-1">
            {messages.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#788096]">
                <Sparkles className="h-8 w-8 mx-auto mb-2 text-[#635BDB]/60" />
                Ask a question about your tasks, projects, workload, attendance, or billing.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div key={idx} className={`rounded-2xl p-3.5 text-sm ${m.role === 'user' ? 'bg-[#635BDB] text-white ml-12' : 'bg-slate-50 text-[#20243A] mr-8 border border-slate-200/70'}`}>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-200/80 flex flex-wrap gap-1.5">
                      {m.sources.map((s: any, i: number) => (
                        <span key={i} className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-[#788096] border border-slate-200">
                          Source: {s.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2">
            <input
              className="erp-input flex-1"
              placeholder="Ask Altezzai AI about your authorized ERP data..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && prompt.trim() && sendChat.mutate(prompt.trim())}
            />
            <button
              type="button"
              onClick={() => prompt.trim() && sendChat.mutate(prompt.trim())}
              disabled={sendChat.isPending}
              className="erp-btn-primary inline-flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" /> Ask
            </button>
          </div>
        </div>

        {/* Right Column: AI Task Drafter + Project Risk */}
        <div className="space-y-6">
          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><Wand2 className="h-4 w-4 text-[#14B8A6]" /> AI Natural-Language Task Draft</h3>
            <select className="erp-input" value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
              <option value="">Select target project...</option>
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <textarea
              className="erp-input min-h-[75px]"
              placeholder='e.g. "Create a high priority backend task for JWT refresh rotation due tomorrow"'
              value={taskPrompt}
              onChange={(e) => setTaskPrompt(e.target.value)}
            />
            <button type="button" onClick={() => draftTask.mutate()} disabled={!taskPrompt.trim()} className="erp-btn-primary w-full">
              Generate Task Draft
            </button>

            {taskDraft?.draft && (
              <div className="rounded-xl border border-[#635BDB]/30 bg-[#F1F0FE]/40 p-3.5 space-y-2 text-xs">
                <p className="font-semibold text-[#20243A]">{taskDraft.draft.title}</p>
                <p className="text-[#788096]">Priority: <strong className="capitalize">{taskDraft.draft.priority}</strong> · Due: {taskDraft.draft.dueDate}</p>
                <button
                  type="button"
                  onClick={() => confirmCreateTask.mutate()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white w-full justify-center"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm &amp; Create Task
                </button>
              </div>
            )}
          </div>

          <div className="erp-card p-5 space-y-3">
            <h3 className="font-semibold text-[#20243A] flex items-center gap-2"><FileSearch className="h-4 w-4 text-[#3985E8]" /> Project Risk Intelligence</h3>
            <select className="erp-input" value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
              <option value="">Choose project to analyze...</option>
              {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button type="button" onClick={() => selectedProjectId && analyzeRisk.mutate(selectedProjectId)} disabled={!selectedProjectId} className="erp-btn-primary w-full">
              Analyze Project Risk
            </button>
            {riskReport && (
              <div className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-[#20243A]">
                  Status: <span className="uppercase text-[#635BDB]">{riskReport.riskLevel}</span> ({riskReport.confidence})
                </p>
                <ul className="list-disc pl-4 text-[#788096] space-y-0.5">
                  {riskReport.identifiedReasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
                </ul>
                <p className="text-[11px] italic text-[#788096]">{riskReport.disclaimer}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
