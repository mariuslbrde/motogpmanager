import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from './core/auth.service';
import { MotogpApiService } from './core/motogp-api.service';
import { GrandPrix, RaceResult, Rider, Team } from './core/models';
import { finalize } from 'rxjs';

type Section = 'teams' | 'riders' | 'grandprix';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  username = '';
  password = '';
  section: Section = 'grandprix';

  error = '';
  notice = '';
  loading = false;
  savingTeam = false;

  teamForm = { name: '', manufacturer: '' };
  editingTeamId: number | null = null;

  teams: Team[] = [];
  riders: Rider[] = [];
  grandPrix: GrandPrix[] = [];
  selectedGrandPrix: GrandPrix | null = null;
  results: RaceResult[] = [];

  constructor(
    readonly auth: AuthService,
    private readonly api: MotogpApiService
  ) {}

  login(): void {
    this.error = '';
    this.notice = '';
    this.auth.setCredentials(this.username, this.password);
    this.password = '';

    this.api.getCurrentUser().subscribe({
      next: profile => {
        this.username = profile.username;
        this.auth.setRole(profile.role);
        this.loadSection();
      },
      error: (error: unknown) => {
        this.auth.logout();
        this.handleError(error);
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.teams = [];
    this.riders = [];
    this.grandPrix = [];
    this.results = [];
    this.selectedGrandPrix = null;
    this.cancelTeamEdit();
    this.error = '';
    this.notice = '';
  }

  showSection(section: Section): void {
    this.section = section;
    this.selectedGrandPrix = null;
    this.results = [];
    this.error = '';
    this.notice = '';
    this.loadSection();
  }

  loadSection(): void {
    this.error = '';
    this.loading = true;

    if (this.section === 'teams') {
      this.api.getTeams().subscribe({
        next: page => {
          this.teams = page.content;
          this.loading = false;
        },
        error: (error: unknown) => this.handleError(error)
      });
      return;
    }

    if (this.section === 'riders') {
      this.api.getRiders().subscribe({
        next: page => {
          this.riders = page.content;
          this.loading = false;
        },
        error: (error: unknown) => this.handleError(error)
      });
      return;
    }

    this.api.getGrandPrix().subscribe({
      next: page => {
        this.grandPrix = page.content;
        this.loading = false;
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  selectGrandPrix(grandPrix: GrandPrix): void {
    this.selectedGrandPrix = grandPrix;
    this.results = [];
    this.error = '';
    this.loading = true;

    this.api.getResults(grandPrix.id).subscribe({
      next: page => {
        this.results = page.content;
        this.loading = false;
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  downloadPdf(): void {
    const grandPrix = this.selectedGrandPrix;
    if (!grandPrix) {
      return;
    }

    this.api.getResultsPdf(grandPrix.id).subscribe({
      next: pdf => {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = `grand-prix-${grandPrix.id}-results.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  editTeam(team: Team): void {
    if (!this.auth.isAdmin) {
      return;
    }

    this.editingTeamId = team.id;
    this.teamForm = {
      name: team.name,
      manufacturer: team.manufacturer
    };
    this.notice = '';
    this.error = '';
  }

  cancelTeamEdit(): void {
    this.editingTeamId = null;
    this.teamForm = { name: '', manufacturer: '' };
  }

  saveTeam(): void {
    if (!this.auth.isAdmin || this.savingTeam) {
      return;
    }

    this.error = '';
    this.notice = '';
    this.savingTeam = true;

    const request = {
      name: this.teamForm.name.trim(),
      manufacturer: this.teamForm.manufacturer.trim()
    };

    const operation = this.editingTeamId === null
      ? this.api.createTeam(request)
      : this.api.updateTeam(this.editingTeamId, request);

    operation.subscribe({
      next: team => {
        this.savingTeam = false;
        this.notice = this.editingTeamId === null
          ? `Team "${team.name}" created.`
          : `Team "${team.name}" updated.`;
        this.cancelTeamEdit();
        this.loadSection();
      },
      error: (error: unknown) => {
        this.savingTeam = false;
        this.handleError(error);
      }
    });
  }

  deleteTeam(team: Team): void {
    if (!this.auth.isAdmin) {
      return;
    }

    if (!window.confirm(`Delete "${team.name}"? This cannot be undone.`)) {
      return;
    }

    this.error = '';
    this.notice = '';

    this.api.deleteTeam(team.id).subscribe({
      next: () => {
        this.notice = `Team "${team.name}" deleted.`;
        this.loadSection();
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  private handleError(error: unknown): void {
    this.loading = false;
    this.savingTeam = false;

    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        this.error = 'Your session was rejected. Please sign in again.';
        this.auth.logout();
      } else if (error.status === 403) {
        this.error = 'This action is only available to an administrator.';
      } else if (error.status === 409) {
        this.error = 'That team name is already in use.';
      } else if (error.status === 0) {
        this.error = 'Cannot reach the API. Check that Spring Boot is running.';
      } else if (error.status === 500) {
        this.error =
          'The server could not complete the request. A team with assigned riders cannot be deleted.';
      } else {
        this.error = `Request failed (${error.status}). Check the API response for details.`;
      }
      return;
    }

    this.error = 'An unexpected error occurred.';
  }
}
