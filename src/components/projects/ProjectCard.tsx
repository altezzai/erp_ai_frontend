import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, FolderKanban } from 'lucide-react';
import { ProjectProgress, ProjectStatusBadge, TaskPriorityBadge } from './ProjectBadges';
import { AvatarGroup } from './ProjectSelector';
import { formatDate } from '@/lib/utils';
import type { ProjectItem } from '@/types/level2';

export const ProjectCard: React.FC<{ project: ProjectItem }> = ({ project }) => {
  const memberPeople = (project.members ?? [])
    .map((m) => m.employee)
    .filter(Boolean);

  return (
    <Link
      to={`/projects/${project.id}`}
      className="erp-card p-5 flex flex-col justify-between gap-4 hover:shadow-soft hover:border-[#635BDB]/40 transition group"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BDB] to-[#3985E8] text-white font-bold text-xs">
              {project.projectKey}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-[#20243A] group-hover:text-[#635BDB] transition">
                {project.name}
              </h3>
              <p className="text-xs text-[#788096]">{project.projectType}</p>
            </div>
          </div>
          <ProjectStatusBadge status={project.status} />
        </div>

        <p className="text-xs text-[#788096] line-clamp-2 leading-relaxed">
          {project.description || 'No project description added yet.'}
        </p>

        <ProjectProgress value={project.progress ?? 0} />
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
        <div className="flex items-center gap-2">
          <AvatarGroup people={memberPeople} max={3} />
          <span className="text-[#788096] inline-flex items-center gap-1">
            <FolderKanban className="h-3.5 w-3.5" /> {project.taskCount ?? 0} tasks
          </span>
        </div>
        <div className="flex items-center gap-2">
          <TaskPriorityBadge priority={project.priority} />
          {project.endDate && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[#788096]">
              <Calendar className="h-3 w-3" /> {formatDate(project.endDate)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
