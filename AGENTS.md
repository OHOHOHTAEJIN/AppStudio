# AI project operating instructions

Respect existing repository documentation, publishing/deployment policies and current workflows. Do not overwrite concurrent work.

## ECC 기반 품질 검증 (필수, 2026-11-28)
작업 전 `.agents/skills/ecc-project-quality/SKILL.md`를 읽고 적용한다. 변경 전 기준값을 확보하고 변경 후 동일 조건에서 측정한다. 기존 CI, 보안 및 운영 규칙은 유지한다. 검증 실패 시 배포하지 않으며 미측정은 미측정으로 표시한다. 코드/콘텐츠 품질, 테스트, 성능, 실제 게시/배포 및 기기 검증을 구분하고 증거 링크를 기록한다. 외부 ECC 설치 스크립트·훅·유료 서비스는 자동 실행하지 않는다.

## 한국어 개발 이력 작성 규칙 (필수, 2026-11-28)
신규 PR 제목·본문, 커밋 메시지, 이슈 제목·본문·댓글, 소스 주석, 개발 문서, 작업 보고, 자체 제작 로그와 작업 흐름의 사용자 표시 이름은 한국어로 작성한다. 코드 식별자, 외부 API 계약, 공식 제품명, 외부 라이브러리 원본 오류 및 호환성에 필요한 식별용 접두사는 유지한다. 기존 이력을 강제 재작성하지 않는다. 자동화 및 후속 작업에도 동일 규칙을 적용한다.

## Unslop 기반 UI/UX 품질 검증 (필수)
UI 변경 전 [Unslop](https://github.com/heydamir/unslop) (Damir Sokolovsky, CC BY 4.0)의 디자인 검토 절차를 적용한다. 공식 스킬은 `skills/unslop` 경로에서 확인한다. 변경 전 화면을 캡처하고 과도한 그라데이션, 발광, 이모지, 과장 문구, 불균일한 간격을 검사한다. 제품에 맞는 방향을 정하고 간격→색상→아이콘→문구→글꼴→배치→디테일→시각자료→모션 순서로 실제 UI를 개선한다. 기존 기능, 접근성, 금융 색상, 실시간 데이터 및 보안 정책을 보존한다. 기존 ECC 테스트와 화면 검증을 통과한 변경만 병합·배포한다. 변경 전후 캡처와 테스트·배포 증거를 기록한다. 규칙 추가만으로 UI 개선 완료라고 보고하지 않는다.
