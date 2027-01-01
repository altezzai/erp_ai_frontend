import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Save, User } from 'lucide-react';
import { api, unwrap } from '@/lib/api';
import { useToast } from '@/components/common/ToastNotification';
import { FormDialog } from '@/components/common/FormDialog';
import { DepartmentSelector } from '@/components/common/DepartmentSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { getApiErrorMessage } from '@/lib/utils';
import type { Designation, Employee, WorkPolicy } from '@/types/erp';

interface EditEmployeeDialogProps {
  employee: Employee | null;
  onClose: () => void;
}

type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';

function toDateInput(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export const EditEmployeeDialog: React.FC<EditEmployeeDialogProps> = ({ employee, onClose }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [workLocation, setWorkLocation] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [workPolicy, setWorkPolicy] = useState<WorkPolicy>('office_only');
  const [joiningDate, setJoiningDate] = useState('');
  const [experienceYears, setExperienceYears] = useState<string>('0');
  const [skillsText, setSkillsText] = useState('');

  const designationsQuery = useQuery({
    queryKey: ['designations'],
    enabled: Boolean(employee),
    queryFn: async () => unwrap<Designation[]>(await api.get('/designations')),
  });

  useEffect(() => {
    if (!employee) return;
    setFirstName(employee.firstName || '');
    setLastName(employee.lastName || '');
    setEmail(employee.email || '');
    setPhone(employee.phone || '');
    setGender(employee.gender || '');
    setDateOfBirth(toDateInput(employee.dateOfBirth));
    setWorkLocation(employee.workLocation || '');
    setDepartmentId(employee.departmentId || '');
    setDesignationId(employee.designationId || '');
    setReportingManagerId(employee.reportingManagerId || '');
    setEmploymentType(employee.employmentType || 'full_time');
    setWorkPolicy(employee.workPolicy || 'office_only');
    setJoiningDate(toDateInput(employee.joiningDate));
    setExperienceYears(String(employee.experienceYears ?? 0));
    setSkillsText((employee.skills ?? []).join(', '));
  }, [employee]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!employee) return;
      const parsedExp = Number(experienceYears);
      return api.patch(`/employees/${employee.id}`, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        gender: gender || null,
        dateOfBirth: dateOfBirth || null,
        workLocation: workLocation.trim() || null,
        departmentId: departmentId || null,
        designationId: designationId || null,
        reportingManagerId: reportingManagerId || null,
        employmentType,
        workPolicy,
        joiningDate: joiningDate || null,
        experienceYears: Number.isFinite(parsedExp) && parsedExp >= 0 ? parsedExp : 0,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
    },
    onSuccess: () => {
      if (employee) {
        void queryClient.invalidateQueries({ queryKey: ['employees'] });
        void queryClient.invalidateQueries({ queryKey: ['employees', employee.id] });
        void queryClient.invalidateQueries({ queryKey: ['employees-selector'] });
      }
      toast({
        title: 'Employee updated',
        description: `${firstName.trim()} ${lastName.trim()}'s profile has been saved.`,
        variant: 'success',
      });
      onClose();
    },
    onError: (err) =>
      toast({
        title: 'Update failed',
        description: getApiErrorMessage(err, 'Could not update employee details'),
        variant: 'error',
      }),
  });

  return (
    <FormDialog
      open={Boolean(employee)}
      onClose={onClose}
      title={employee ? `Edit ${employee.firstName} ${employee.lastName}` : 'Edit Employee'}
      description={employee ? `Employee Code: ${employee.employeeCode}` : undefined}
      maxWidth="lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate();
        }}
        className="space-y-6"
      >
        {/* Personal Details */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#635BDB]">
            <User className="h-3.5 w-3.5" /> Personal Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">First Name</label>
              <input required className="erp-input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Last Name</label>
              <input required className="erp-input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Work Email</label>
              <input required type="email" className="erp-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Phone</label>
              <input className="erp-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
            </div>
            <div>
              <label className="erp-label">Gender</label>
              <select className="erp-input" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non_binary">Non-binary</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Date of Birth</label>
              <input type="date" className="erp-input" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="erp-label">Work Location</label>
              <input
                className="erp-input"
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder="e.g. Kochi HQ / Remote"
              />
            </div>
          </div>
        </div>

        {/* Role & Organization */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#635BDB]">
            <Briefcase className="h-3.5 w-3.5" /> Role &amp; Organization
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="erp-label">Department</label>
              <DepartmentSelector value={departmentId} onChange={setDepartmentId} />
            </div>
            <div>
              <label className="erp-label">Designation</label>
              <select className="erp-input" value={designationId} onChange={(e) => setDesignationId(e.target.value)}>
                <option value="">Select designation</option>
                {(designationsQuery.data ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="erp-label">Reporting Manager</label>
              <EmployeeSelector
                value={reportingManagerId}
                onChange={setReportingManagerId}
                excludeId={employee?.id}
                placeholder="No reporting manager"
              />
            </div>
            <div>
              <label className="erp-label">Employment Type</label>
              <select
                className="erp-input"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
              >
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
                <option value="consultant">Consultant</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Work Policy</label>
              <select
                className="erp-input"
                value={workPolicy}
                onChange={(e) => setWorkPolicy(e.target.value as WorkPolicy)}
              >
                <option value="office_only">Office Only (WFH needs approval)</option>
                <option value="hybrid">Hybrid (Office or WFH)</option>
                <option value="remote">Remote (No office geofence)</option>
              </select>
            </div>
            <div>
              <label className="erp-label">Joining Date</label>
              <input type="date" className="erp-input" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
            </div>
            <div>
              <label className="erp-label">Experience (Years)</label>
              <input
                type="number"
                min={0}
                max={60}
                className="erp-input"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="erp-label">Skills (comma separated)</label>
              <input
                className="erp-input"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="TypeScript, React, Operations, Sales"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className="erp-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={updateMutation.isPending} className="erp-btn-primary">
            <Save className="h-4 w-4" />
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </FormDialog>
  );
};
