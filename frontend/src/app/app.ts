import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef,Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, finalize } from 'rxjs';
import { AuthService } from './core/auth.service';
import { MotogpApiService } from './core/motogp-api.service';
import {
  GrandPrix,
  GrandPrixRequest,
  Page,
  RaceResult,
  Rider,
  RiderRequest,
  Team,
  AdminUser,
  UserRole
} from './core/models';

type Section = 'teams' | 'riders' | 'grandprix' | 'users';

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
  loadingList = false;
  loadingResults = false;
  saving = false;

  teams: Team[] = [];
  riders: Rider[] = [];
  grandPrix: GrandPrix[] = [];
  selectedGrandPrix: GrandPrix | null = null;
  results: RaceResult[] = [];

  teamForm = { name: '', manufacturer: '' };
  riderForm = {
    firstName: '',
    lastName: '',
    nationality: '',
    number: null as number | null,
    teamId: null as number | null
  };
  grandPrixForm = {
    name: '',
    country: '',
    circuit: '',
    raceDate: ''
  };

  editingTeamId: number | null = null;
  editingRiderId: number | null = null;
  editingGrandPrixId: number | null = null;

  private listRequest?: Subscription;
  private resultsRequest?: Subscription;

  adminUsers: AdminUser[] = [];

  adminUserForm: {
    username: string;
    password: string;
    role: UserRole;
  } = {
    username: '',
    password: '',
    role: 'USER'
  };

  editingAdminUserId: number | null = null;

  showLoginForm = false;
  favoriteRiderId: number | null = null;
  favoriteTeamId: number | null = null;


  constructor(
    readonly auth: AuthService,
    private readonly api: MotogpApiService,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.loadSection();
  }

  login(): void {
    this.error = '';
    this.auth.setCredentials(this.username, this.password);
    this.password = '';

    this.api.getCurrentUser().subscribe({
      next: profile => {
        this.username = profile.username;
        this.auth.setRole(profile.role);
        this.favoriteRiderId = profile.favoriteRiderId;
        this.favoriteTeamId = profile.favoriteTeamId;
        this.showLoginForm = false;
        this.loadSection();
      },
      error: (error: unknown) => {
        this.auth.logout();
        this.handleError(error);
      }
    });
  }

  private loadAdminUsers(): void {
    this.listRequest = this.api.getAdminUsers().pipe(
      finalize((): void => {
        this.loadingList = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: users => this.adminUsers = users,
      error: (error: unknown) => this.handleError(error)
    });
  }

  logout(): void {
    this.listRequest?.unsubscribe();
    this.resultsRequest?.unsubscribe();
    this.auth.logout();
    //this.teams = [];
    //this.riders = [];
    //this.grandPrix = [];
    //this.results = [];
    this.selectedGrandPrix = null;
    this.cancelEdit();
    this.error = '';
    this.notice = '';

    this.favoriteRiderId = null;
    this.favoriteTeamId = null;
    this.section = 'grandprix';
    this.showLoginForm = false;

    this.loadSection()
  }

  showSection(section: Section): void {
    this.resultsRequest?.unsubscribe();
    this.loadingResults = false;
    this.section = section;
    this.selectedGrandPrix = null;
    this.results = [];
    this.error = '';
    this.notice = '';
    this.cancelEdit();
    this.loadSection();
  }

  loadSection(): void {
    this.listRequest?.unsubscribe();
    this.error = '';
    this.loadingList = true;

    if (this.section === 'users') {
      this.loadAdminUsers();
      return;
    }

    if (this.section === 'teams') {
      this.loadPage(this.api.getTeams(), page => {
        this.teams = page;
      });
    } else if (this.section === 'riders') {
      this.loadPage(this.api.getRiders(), page => {
        this.riders = page;
        if (this.auth.isAdmin && this.teams.length === 0) {
          this.loadTeamsForRiderForm();
        }
      });
    } else {
      this.loadPage(this.api.getGrandPrix(), page => {
        this.grandPrix = page;
      });
    }
  }

  private loadPage<T>(
    request: Observable<Page<T>>,
    onLoaded: (items: T[]) => void
  ): void {
    this.listRequest = request.pipe(
      finalize((): void => {
        this.loadingList = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: page => onLoaded(page.content),
      error: (error: unknown) => this.handleError(error)
    });
  }

  private loadTeamsForRiderForm(): void {
    this.api.getTeams().subscribe({
      next: page => this.teams = page.content,
      error: (error: unknown) => this.handleError(error)
    });
  }

  selectGrandPrix(grandPrix: GrandPrix): void {
    this.resultsRequest?.unsubscribe();
    this.selectedGrandPrix = grandPrix;
    this.results = [];
    this.error = '';
    this.loadingResults = true;

    this.resultsRequest = this.api.getResults(grandPrix.id).pipe(
      finalize(() => {
        this.loadingResults = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: page => this.results = page.content,
      error: (error: unknown) => this.handleError(error)
    });
  }

  downloadPdf(grandPrix: GrandPrix): void {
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
    this.editingTeamId = team.id;
    this.teamForm = { name: team.name, manufacturer: team.manufacturer };
    this.notice = '';
    this.error = '';
  }

  editRider(rider: Rider): void {
    this.editingRiderId = rider.id;
    this.riderForm = {
      firstName: rider.firstName,
      lastName: rider.lastName,
      nationality: rider.nationality,
      number: rider.number,
      teamId: rider.team.id
    };
    this.notice = '';
    this.error = '';
  }

  editGrandPrix(grandPrix: GrandPrix): void {
    this.editingGrandPrixId = grandPrix.id;
    this.grandPrixForm = {
      name: grandPrix.name,
      country: grandPrix.country,
      circuit: grandPrix.circuit,
      raceDate: grandPrix.raceDate
    };
    this.notice = '';
    this.error = '';
  }

  cancelEdit(): void {
    this.editingTeamId = null;
    this.editingRiderId = null;
    this.editingGrandPrixId = null;
    this.teamForm = { name: '', manufacturer: '' };
    this.riderForm = {
      firstName: '',
      lastName: '',
      nationality: '',
      number: null,
      teamId: null
    };
    this.grandPrixForm = {
      name: '',
      country: '',
      circuit: '',
      raceDate: ''
    };

    this.editingAdminUserId = null;
    this.adminUserForm = {
      username: '',
      password: '',
      role: 'USER'
    };
  }

  saveTeam(): void {
    const request = {
      name: this.teamForm.name.trim(),
      manufacturer: this.teamForm.manufacturer.trim()
    };
    const operation = this.editingTeamId === null
      ? this.api.createTeam(request)
      : this.api.updateTeam(this.editingTeamId, request);
    const message = this.editingTeamId === null ? 'Team created.' : 'Team updated.';

    this.runSave(operation, message);
  }

  saveRider(): void {
    if (this.riderForm.number === null || this.riderForm.teamId === null) {
      this.error = 'Enter a rider number and select a team.';
      return;
    }

    const request: RiderRequest = {
      firstName: this.riderForm.firstName.trim(),
      lastName: this.riderForm.lastName.trim(),
      nationality: this.riderForm.nationality.trim(),
      number: Number(this.riderForm.number),
      teamId: Number(this.riderForm.teamId)
    };
    const operation = this.editingRiderId === null
      ? this.api.createRider(request)
      : this.api.updateRider(this.editingRiderId, request);
    const message = this.editingRiderId === null ? 'Rider created.' : 'Rider updated.';

    this.runSave(operation, message);
  }

  saveGrandPrix(): void {
    const request: GrandPrixRequest = {
      name: this.grandPrixForm.name.trim(),
      country: this.grandPrixForm.country.trim(),
      circuit: this.grandPrixForm.circuit.trim(),
      raceDate: this.grandPrixForm.raceDate
    };
    const operation = this.editingGrandPrixId === null
      ? this.api.createGrandPrix(request)
      : this.api.updateGrandPrix(this.editingGrandPrixId, request);
    const message = this.editingGrandPrixId === null
      ? 'Grand Prix created.'
      : 'Grand Prix updated.';

    this.runSave(operation, message);
  }

  private runSave(operation: Observable<unknown>, message: string): void {
    if (!this.auth.isAdmin || this.saving) {
      return;
    }

    this.error = '';
    this.notice = '';
    this.saving = true;

    operation.pipe(
      finalize(() => {
        this.saving = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.notice = message;
        this.cancelEdit();
        this.loadSection();
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  deleteTeam(team: Team): void {
    this.deleteEntity(
      this.api.deleteTeam(team.id),
      `Team "${team.name}" deleted.`
    );
  }

  deleteRider(rider: Rider): void {
    this.deleteEntity(
      this.api.deleteRider(rider.id),
      `Rider "${rider.firstName} ${rider.lastName}" deleted.`
    );
  }

  deleteGrandPrix(grandPrix: GrandPrix): void {
    this.deleteEntity(
      this.api.deleteGrandPrix(grandPrix.id),
      `${grandPrix.name} deleted.`
    );
  }

  private deleteEntity(operation: Observable<void>, message: string): void {
    if (!this.auth.isAdmin || this.saving) {
      return;
    }

    if (!window.confirm(`${message.replace(' deleted.', '')}? This cannot be undone.`)) {
      return;
    }

    this.error = '';
    this.notice = '';
    this.saving = true;

    operation.pipe(
      finalize(() => {
        this.saving = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: () => {
        this.notice = message;
        this.cancelEdit();
        this.loadSection();
      },
      error: (error: unknown) => this.handleError(error)
    });
  }

  private handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        this.error = 'Authentication failed. Please sign in again.';
        this.auth.logout();
        this.cdr.markForCheck();
      } else if (error.status === 403) {
        this.error = 'This action is only available to an administrator.';
        this.cdr.markForCheck();
      } else if (error.status === 404) {
        this.error = 'The requested record no longer exists.';
        this.cdr.markForCheck();
      } else if (error.status === 409) {
        this.error = error.error?.detail
          ?? error.error?.message
          ?? 'This record conflicts with existing data or history.';
        this.cdr.markForCheck();
      } else if (error.status === 0) {
        this.error = 'Cannot reach the API. Check that Spring Boot is running.';
        this.cdr.markForCheck();
      } else {
        this.error = `Request failed (${error.status}). Check the backend logs.`;
        this.cdr.markForCheck();
      }
      return;
    }
    this.cdr.markForCheck();
    this.error = 'An unexpected error occurred.';
  }


  editAdminUser(user: AdminUser): void {
    this.editingAdminUserId = user.id;
    this.adminUserForm = {
      username: user.username,
      password: '',
      role: user.role
    };
    this.notice = '';
    this.error = '';
  }

  saveAdminUser(): void {
    const username = this.adminUserForm.username.trim();

    if (!username) {
      this.error = 'Enter a username.';
      return;
    }

    if (this.editingAdminUserId === null && !this.adminUserForm.password) {
      this.error = 'Enter a password for the new account.';
      return;
    }

    const operation = this.editingAdminUserId === null
      ? this.api.createAdminUser({
        username,
        password: this.adminUserForm.password,
        role: this.adminUserForm.role
      })
      : this.api.updateAdminUser(this.editingAdminUserId, {
        username,
        role: this.adminUserForm.role,
        password: this.adminUserForm.password || null
      });

    const message = this.editingAdminUserId === null
      ? 'User created.'
      : 'User updated.';

    this.runSave(operation, message);
  }

  deleteAdminUser(user: AdminUser): void {
    this.deleteEntity(
      this.api.deleteAdminUser(user.id),
      `User "${user.username}" deleted.`
    );
  }

  pickFavoriteRider(rider: Rider): void {
    const riderId = this.favoriteRiderId === rider.id ? null : rider.id;
    this.saveFavorites(riderId, this.favoriteTeamId);
  }

  pickFavoriteTeam(team: Team): void {
    const teamId = this.favoriteTeamId === team.id ? null : team.id;
    this.saveFavorites(this.favoriteRiderId, teamId);
  }

  private saveFavorites(
    favoriteRiderId: number | null,
    favoriteTeamId: number | null
  ): void {
    if (!this.auth.isAuthenticated || this.saving) {
      return;
    }

    this.error = '';
    this.notice = '';
    this.saving = true;

    this.api.updateFavorites({ favoriteRiderId, favoriteTeamId }).pipe(
      finalize((): void => {
        this.saving = false;
        this.cdr.markForCheck();
      })
    ).subscribe({
      next: profile => {
        this.favoriteRiderId = profile.favoriteRiderId;
        this.favoriteTeamId = profile.favoriteTeamId;
        this.notice = 'Favorites updated.';
      },
      error: (error: unknown) => this.handleError(error)
    });
  }
}
