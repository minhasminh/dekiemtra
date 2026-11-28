import {
  EducationLevelId,
  GradeNumber,
  TeacherPermissionProfileSummary,
} from '../../types/domain';
import {
  getRuleSetForLevel,
  PRIMARY_VALID_GRADES_BY_SUBJECT,
} from './assessmentRules';
import {
  areSubjectNamesEquivalent,
  normalizeCanonicalSubjectName,
} from '../../data/matrixLessonCatalog';

export interface GrantedScopeCombo {
  levelId: EducationLevelId;
  subject: string;
  grade: GradeNumber;
}

export interface ResolveTeacherScopeInput {
  enforceTeacherScope?: boolean;
  teacherPermissionProfile?: TeacherPermissionProfileSummary | null;
  schoolAllowedGrades?: number[];
  userAssignedSubjects?: string[];
  userAssignedGrades?: number[];
  fallbackObservedGrades?: number[];
}

export interface ResolvedTeacherScope {
  isRestricted: boolean;
  effectiveSchoolGrades: GradeNumber[];
  /** Exact allowed (levelId, subject, grade) triples when restricted; null when unrestricted. */
  grantedCombos: GrantedScopeCombo[] | null;
  allowedLevels: EducationLevelId[];
  allAllowedSubjects: string[];
  allAllowedGrades: GradeNumber[];
  isComboAllowed: (
    levelId: EducationLevelId | string,
    subject: string,
    grade: number
  ) => boolean;
  isSubjectAllowed: (
    subject: string,
    levels?: EducationLevelId[]
  ) => boolean;
  getAllowedSubjectsForLevels: (
    levels: EducationLevelId[],
    extraSubjectsWhenUnrestricted?: Array<{
      levelId: EducationLevelId;
      subject: string;
    }>
  ) => string[];
  getAllowedGradesForContext: (
    levels: EducationLevelId[],
    subjectOrAll?: string
  ) => GradeNumber[];
  getDefaultContextForLevel: (targetLevel?: EducationLevelId) => {
    levelId: EducationLevelId;
    subject: string;
    grade: GradeNumber;
  };
}

const ALL_VALID_GRADES: GradeNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function normalizeLevelEnum(
  levelId: EducationLevelId | string | undefined,
  grade?: number
): EducationLevelId {
  if (levelId === EducationLevelId.PRIMARY || levelId === 'PRIMARY') {
    return EducationLevelId.PRIMARY;
  }
  if (
    levelId === EducationLevelId.LOWER_SECONDARY ||
    levelId === 'LOWER_SECONDARY'
  ) {
    return EducationLevelId.LOWER_SECONDARY;
  }
  return grade && grade >= 1 && grade <= 5
    ? EducationLevelId.PRIMARY
    : EducationLevelId.LOWER_SECONDARY;
}

function isValidGrade(g: number): g is GradeNumber {
  return Number.isInteger(g) && g >= 1 && g <= 9;
}

function sortVietnamese(items: Iterable<string>): string[] {
  return Array.from(new Set(items)).sort((a, b) =>
    a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' })
  );
}

/**
 * Resolves the exact allowed (Cấp học, Môn học, Khối lớp) scope for a user in
 * Question Bank / Smart Import workspaces. Prevents Cartesian-product leaks and
 * prevents falling back to unassigned subjects/grades when restricted.
 */
export function resolveTeacherScope(
  input: ResolveTeacherScopeInput
): ResolvedTeacherScope {
  const {
    enforceTeacherScope = false,
    teacherPermissionProfile,
    schoolAllowedGrades,
    userAssignedSubjects,
    userAssignedGrades,
    fallbackObservedGrades,
  } = input;

  const normalizedSchoolGrades: GradeNumber[] = (() => {
    const src =
      schoolAllowedGrades && schoolAllowedGrades.length > 0
        ? schoolAllowedGrades
        : fallbackObservedGrades && fallbackObservedGrades.length > 0
        ? fallbackObservedGrades
        : ALL_VALID_GRADES;
    const cleaned = Array.from(
      new Set(src.map(Number).filter(isValidGrade))
    ).sort((a, b) => a - b);
    return cleaned.length > 0 ? cleaned : ALL_VALID_GRADES;
  })();

  const schoolLevels: EducationLevelId[] = [];
  if (normalizedSchoolGrades.some((g) => g >= 1 && g <= 5)) {
    schoolLevels.push(EducationLevelId.PRIMARY);
  }
  if (normalizedSchoolGrades.some((g) => g >= 6 && g <= 9)) {
    schoolLevels.push(EducationLevelId.LOWER_SECONDARY);
  }
  const baseSchoolLevels: EducationLevelId[] =
    schoolLevels.length > 0
      ? schoolLevels
      : [EducationLevelId.PRIMARY, EducationLevelId.LOWER_SECONDARY];

  const hasProfileRecords = Boolean(
    teacherPermissionProfile &&
      Array.isArray(teacherPermissionProfile.normalizedRecords) &&
      teacherPermissionProfile.normalizedRecords.length > 0
  );
  const hasProfileAllocations = Boolean(
    teacherPermissionProfile &&
      Array.isArray(teacherPermissionProfile.subjectAllocations) &&
      teacherPermissionProfile.subjectAllocations.length > 0
  );
  const hasAssignedSubjects = Boolean(
    userAssignedSubjects && userAssignedSubjects.some((s) => String(s || '').trim())
  );
  const hasAssignedGrades = Boolean(
    userAssignedGrades && userAssignedGrades.some((g) => isValidGrade(Number(g)))
  );

  const isRestricted = Boolean(
    enforceTeacherScope &&
      (hasProfileRecords ||
        hasProfileAllocations ||
        hasAssignedSubjects ||
        hasAssignedGrades)
  );

  let grantedCombos: GrantedScopeCombo[] | null = null;

  if (isRestricted) {
    const rawCombos: GrantedScopeCombo[] = [];
    const pushCombo = (
      levelId: EducationLevelId,
      subjectRaw: string,
      gradeNum: number
    ) => {
      if (!isValidGrade(gradeNum)) return;
      // Ensure grade matches levelId (1-5 PRIMARY, 6-9 LOWER_SECONDARY)
      const expectedLevel =
        gradeNum <= 5
          ? EducationLevelId.PRIMARY
          : EducationLevelId.LOWER_SECONDARY;
      if (expectedLevel !== levelId) return;
      const canonical = normalizeCanonicalSubjectName(subjectRaw, levelId).trim();
      if (!canonical) return;
      if (
        !rawCombos.some(
          (c) =>
            c.levelId === levelId &&
            c.grade === gradeNum &&
            areSubjectNamesEquivalent(c.subject, canonical)
        )
      ) {
        rawCombos.push({ levelId, subject: canonical, grade: gradeNum });
      }
    };

    if (hasProfileRecords && teacherPermissionProfile) {
      for (const rec of teacherPermissionProfile.normalizedRecords) {
        const g = Number(rec.GradeId);
        const lvl = normalizeLevelEnum(rec.EducationLevelId, g);
        pushCombo(lvl, String(rec.SubjectName || ''), g);
      }
    }

    if (rawCombos.length === 0 && hasProfileAllocations && teacherPermissionProfile) {
      for (const alloc of teacherPermissionProfile.subjectAllocations) {
        const lvl = normalizeLevelEnum(alloc.educationLevelId);
        for (const gRaw of alloc.grades || []) {
          pushCombo(lvl, String(alloc.subjectName || ''), Number(gRaw));
        }
      }
    }

    if (rawCombos.length === 0 && (hasAssignedSubjects || hasAssignedGrades)) {
      const assignedGradePool: GradeNumber[] = hasAssignedGrades
        ? Array.from(
            new Set(
              (userAssignedGrades || []).map(Number).filter(isValidGrade)
            )
          ).sort((a, b) => a - b)
        : normalizedSchoolGrades;

      const schoolIntersectedPool = assignedGradePool.filter((g) =>
        normalizedSchoolGrades.includes(g)
      );
      const effectivePool =
        schoolIntersectedPool.length > 0 ? schoolIntersectedPool : assignedGradePool;

      for (const g of effectivePool) {
        const lvl =
          g <= 5 ? EducationLevelId.PRIMARY : EducationLevelId.LOWER_SECONDARY;
        const lvlRuleSubjects = getRuleSetForLevel(lvl).subjects;
        const otherLvl =
          lvl === EducationLevelId.PRIMARY
            ? EducationLevelId.LOWER_SECONDARY
            : EducationLevelId.PRIMARY;
        const otherRuleSubjects = getRuleSetForLevel(otherLvl).subjects;

        const candidateSubjects = hasAssignedSubjects
          ? (userAssignedSubjects || []).map((s) => String(s || '').trim()).filter(Boolean)
          : lvlRuleSubjects;

        for (const rawSubj of candidateSubjects) {
          const canonical = normalizeCanonicalSubjectName(rawSubj, lvl);
          const inThisLevel = lvlRuleSubjects.some((rs) =>
            areSubjectNamesEquivalent(rs, canonical)
          );
          const inOtherLevelOnly =
            !inThisLevel &&
            otherRuleSubjects.some((rs) =>
              areSubjectNamesEquivalent(rs, normalizeCanonicalSubjectName(rawSubj, otherLvl))
            );
          if (inOtherLevelOnly) continue;

          if (lvl === EducationLevelId.PRIMARY) {
            const validPrimaryGrades = PRIMARY_VALID_GRADES_BY_SUBJECT[canonical];
            if (validPrimaryGrades && !validPrimaryGrades.includes(g)) {
              continue;
            }
          }
          pushCombo(lvl, canonical, g);
        }
      }
    }

    // Intersect with school-allowed grades when there is an overlap,
    // while never expanding beyond the teacher's own granted combos.
    const schoolScopedCombos = rawCombos.filter((c) =>
      normalizedSchoolGrades.includes(c.grade)
    );
    grantedCombos =
      schoolScopedCombos.length > 0 ? schoolScopedCombos : rawCombos;
  }

  const allowedLevels: EducationLevelId[] = (() => {
    if (grantedCombos) {
      const lvls: EducationLevelId[] = [];
      if (grantedCombos.some((c) => c.levelId === EducationLevelId.PRIMARY)) {
        lvls.push(EducationLevelId.PRIMARY);
      }
      if (
        grantedCombos.some((c) => c.levelId === EducationLevelId.LOWER_SECONDARY)
      ) {
        lvls.push(EducationLevelId.LOWER_SECONDARY);
      }
      return lvls;
    }
    return baseSchoolLevels;
  })();

  const getAllowedSubjectsForLevels = (
    levels: EducationLevelId[],
    extraSubjectsWhenUnrestricted?: Array<{
      levelId: EducationLevelId;
      subject: string;
    }>
  ): string[] => {
    const activeLevels = levels.filter((l) => allowedLevels.includes(l));
    if (grantedCombos) {
      return sortVietnamese(
        grantedCombos
          .filter((c) => activeLevels.includes(c.levelId))
          .map((c) => c.subject)
      );
    }
    const set = new Set<string>();
    for (const lvl of activeLevels) {
      for (const s of getRuleSetForLevel(lvl).subjects) {
        set.add(s);
      }
    }
    if (extraSubjectsWhenUnrestricted) {
      for (const item of extraSubjectsWhenUnrestricted) {
        if (activeLevels.includes(item.levelId) && item.subject.trim()) {
          set.add(normalizeCanonicalSubjectName(item.subject, item.levelId));
        }
      }
    }
    return sortVietnamese(set);
  };

  const getAllowedGradesForContext = (
    levels: EducationLevelId[],
    subjectOrAll: string = 'ALL'
  ): GradeNumber[] => {
    const activeLevels = levels.filter((l) => allowedLevels.includes(l));
    if (grantedCombos) {
      const matching = grantedCombos.filter((c) => {
        if (!activeLevels.includes(c.levelId)) return false;
        if (subjectOrAll && subjectOrAll !== 'ALL') {
          return areSubjectNamesEquivalent(c.subject, subjectOrAll);
        }
        return true;
      });
      return Array.from(new Set(matching.map((c) => c.grade))).sort(
        (a, b) => a - b
      );
    }

    let levelGrades = normalizedSchoolGrades.filter((g) => {
      if (g >= 1 && g <= 5) return activeLevels.includes(EducationLevelId.PRIMARY);
      if (g >= 6 && g <= 9) {
        return activeLevels.includes(EducationLevelId.LOWER_SECONDARY);
      }
      return false;
    });

    if (
      subjectOrAll &&
      subjectOrAll !== 'ALL' &&
      activeLevels.length === 1 &&
      activeLevels[0] === EducationLevelId.PRIMARY
    ) {
      const canonicalSubj = normalizeCanonicalSubjectName(
        subjectOrAll,
        EducationLevelId.PRIMARY
      );
      const validPrimaryGrades = PRIMARY_VALID_GRADES_BY_SUBJECT[canonicalSubj];
      if (validPrimaryGrades && validPrimaryGrades.length > 0) {
        const intersected = levelGrades.filter((g) =>
          validPrimaryGrades.includes(g)
        );
        if (intersected.length > 0) {
          levelGrades = intersected;
        }
      }
    }

    return levelGrades;
  };

  const isComboAllowed = (
    levelId: EducationLevelId | string,
    subject: string,
    grade: number
  ): boolean => {
    const g = Number(grade);
    if (!isValidGrade(g)) return false;
    const normLvl = normalizeLevelEnum(levelId, g);
    if (grantedCombos) {
      return grantedCombos.some(
        (c) =>
          c.levelId === normLvl &&
          c.grade === g &&
          areSubjectNamesEquivalent(c.subject, subject)
      );
    }
    if (!normalizedSchoolGrades.includes(g)) return false;
    return allowedLevels.includes(normLvl);
  };

  const isSubjectAllowed = (
    subject: string,
    levels?: EducationLevelId[]
  ): boolean => {
    const targetLevels = levels && levels.length > 0 ? levels : allowedLevels;
    const allowedSubjs = getAllowedSubjectsForLevels(targetLevels);
    return allowedSubjs.some((s) => areSubjectNamesEquivalent(s, subject));
  };

  const allAllowedSubjects = getAllowedSubjectsForLevels(allowedLevels);
  const allAllowedGrades = getAllowedGradesForContext(allowedLevels, 'ALL');

  const getDefaultContextForLevel = (
    targetLevel?: EducationLevelId
  ): {
    levelId: EducationLevelId;
    subject: string;
    grade: GradeNumber;
  } => {
    const chosenLevel =
      targetLevel && allowedLevels.includes(targetLevel)
        ? targetLevel
        : allowedLevels[0] || EducationLevelId.LOWER_SECONDARY;
    const subjectsForLevel = getAllowedSubjectsForLevels([chosenLevel]);
    const rules = getRuleSetForLevel(chosenLevel);
    const chosenSubject = subjectsForLevel[0] || rules.subjects[0] || 'Toán';
    const gradesForSubj = getAllowedGradesForContext([chosenLevel], chosenSubject);
    const chosenGrade =
      gradesForSubj[0] ||
      getAllowedGradesForContext([chosenLevel], 'ALL')[0] ||
      rules.grades[0];
    return {
      levelId: chosenLevel,
      subject: chosenSubject,
      grade: chosenGrade,
    };
  };

  return {
    isRestricted,
    effectiveSchoolGrades: normalizedSchoolGrades,
    grantedCombos,
    allowedLevels,
    allAllowedSubjects,
    allAllowedGrades,
    isComboAllowed,
    isSubjectAllowed,
    getAllowedSubjectsForLevels,
    getAllowedGradesForContext,
    getDefaultContextForLevel,
  };
}
